import { GoogleGenAI, type SchemaUnion } from "@google/genai";
import { getAiConfig } from "./env";
import { AiRateLimitError, AiServiceError } from "./errors";

const globalForGemini = globalThis as unknown as {
  geminiClient?: GoogleGenAI;
  geminiApiKey?: string;
};

function getGeminiClient(): GoogleGenAI {
  const { geminiApiKey } = getAiConfig();
  if (
    !globalForGemini.geminiClient ||
    globalForGemini.geminiApiKey !== geminiApiKey
  ) {
    globalForGemini.geminiClient = new GoogleGenAI({ apiKey: geminiApiKey });
    globalForGemini.geminiApiKey = geminiApiKey;
  }
  return globalForGemini.geminiClient;
}

function isRateLimitError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /\b429\b|RESOURCE_EXHAUSTED|quota|rate limit/i.test(msg);
}

function isModelUnavailableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /\b404\b|NOT_FOUND|no longer available|\b503\b|UNAVAILABLE/i.test(msg);
}

const FALLBACK_CHAT_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.5-flash",
  "gemini-3.6-flash",
];

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /\b503\b|\b502\b|UNAVAILABLE|ETIMEDOUT|ECONNRESET/i.test(msg);
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (isRateLimitError(error)) {
        if (attempt < maxRetries) {
          await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
          continue;
        }
        throw new AiRateLimitError();
      }
      if (isTransientError(error) && attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

export async function generateEmbeddings(
  texts: string[],
  taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY",
): Promise<number[][]> {
  if (texts.length === 0) return [];

  const config = getAiConfig();
  const ai = getGeminiClient();
  const BATCH_SIZE = 40;
  const allVectors: number[][] = [];

  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const chunk = texts
      .slice(i, i + BATCH_SIZE)
      .map((t) => (t.trim() ? t.trim().slice(0, 6000) : "empty"));

    const response = await withRetry(() =>
      ai.models.embedContent({
        model: config.geminiEmbeddingModel,
        contents: chunk,
        config: {
          taskType,
          outputDimensionality: config.embeddingDimension,
        },
      }),
    );

    const embeddings = response.embeddings ?? [];
    if (embeddings.length !== chunk.length) {
      throw new AiServiceError(
        `Embedding count mismatch: expected ${chunk.length}, got ${embeddings.length}.`,
        502,
        "EMBEDDING_FAILED",
      );
    }

    for (const emb of embeddings) {
      if (!emb.values || emb.values.length === 0) {
        throw new AiServiceError(
          "Gemini returned an empty embedding vector.",
          502,
          "EMBEDDING_FAILED",
        );
      }
      allVectors.push(emb.values);
    }
  }

  return allVectors;
}

export async function generateQueryEmbedding(query: string): Promise<number[]> {
  const vectors = await generateEmbeddings([query], "RETRIEVAL_QUERY");
  return vectors[0] ?? [];
}

export async function generateStructuredResponse<T>(params: {
  systemInstruction: string;
  prompt: string;
  responseSchema: SchemaUnion;
  temperature?: number;
  maxOutputTokens?: number;
  signal?: AbortSignal;
}): Promise<T> {
  const config = getAiConfig();
  const ai = getGeminiClient();

  const candidateModels = Array.from(
    new Set([config.geminiChatModel, ...FALLBACK_CHAT_MODELS]),
  );

  let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null =
    null;
  let lastError: unknown;

  for (const modelName of candidateModels) {
    try {
      response = await withRetry(() =>
        ai.models.generateContent({
          model: modelName,
          contents: params.prompt,
          config: {
            systemInstruction: params.systemInstruction,
            temperature: params.temperature ?? 0.2,
            maxOutputTokens: params.maxOutputTokens ?? 1400,
            responseMimeType: "application/json",
            responseSchema: params.responseSchema,
            abortSignal: params.signal,
          },
        }),
      );
      break;
    } catch (error) {
      lastError = error;
      if (isModelUnavailableError(error)) {
        continue;
      }
      throw error;
    }
  }

  if (!response) {
    throw lastError instanceof Error
      ? lastError
      : new AiServiceError("All Gemini models failed.", 502, "MODEL_UNAVAILABLE");
  }

  const rawText = response.text?.trim() ?? "";
  if (!rawText) {
    throw new AiServiceError(
      "Gemini returned an empty response.",
      502,
      "EMPTY_LLM_RESPONSE",
    );
  }

  try {
    return JSON.parse(rawText) as T;
  } catch {
    // Attempt cleanup in case model wrapped JSON in code fences
    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();
    return JSON.parse(cleaned) as T;
  }
}

