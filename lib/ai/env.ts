import { AiConfigurationError } from "./errors";

export interface AiRuntimeConfig {
  geminiApiKey: string;
  geminiChatModel: string;
  geminiEmbeddingModel: string;
  embeddingDimension: number;
  pineconeApiKey: string;
  pineconeIndexName: string;
  pineconeHost?: string;
}

export interface AiConfigStatus {
  configured: boolean;
  missingKeys: string[];
  chatModel: string;
  embeddingModel: string;
  embeddingDimension: number;
  indexName: string | null;
}

const DEFAULT_CHAT_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_EMBEDDING_MODEL = "gemini-embedding-001";
const DEFAULT_EMBEDDING_DIMENSION = 1024;

function parseDimension(raw: string | undefined): number {
  const parsed = raw ? Number.parseInt(raw, 10) : NaN;
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_EMBEDDING_DIMENSION;
  }
  return parsed;
}

export function getAiConfigStatus(): AiConfigStatus {
  const missingKeys: string[] = [];

  const geminiApiKey = process.env.GEMINI_API_KEY?.trim() || "";
  const pineconeApiKey = process.env.PINECONE_API_KEY?.trim() || "";
  const pineconeIndexName = process.env.PINECONE_INDEX_NAME?.trim() || "";

  if (!geminiApiKey) missingKeys.push("GEMINI_API_KEY");
  if (!pineconeApiKey) missingKeys.push("PINECONE_API_KEY");
  if (!pineconeIndexName) missingKeys.push("PINECONE_INDEX_NAME");

  return {
    configured: missingKeys.length === 0,
    missingKeys,
    chatModel: process.env.GEMINI_CHAT_MODEL?.trim() || DEFAULT_CHAT_MODEL,
    embeddingModel:
      process.env.GEMINI_EMBEDDING_MODEL?.trim() || DEFAULT_EMBEDDING_MODEL,
    embeddingDimension: parseDimension(process.env.GEMINI_EMBEDDING_DIMENSION),
    indexName: pineconeIndexName || null,
  };
}

export function getAiConfig(): AiRuntimeConfig {
  const status = getAiConfigStatus();
  if (!status.configured) {
    throw new AiConfigurationError(status.missingKeys);
  }

  return {
    geminiApiKey: process.env.GEMINI_API_KEY!.trim(),
    geminiChatModel: status.chatModel,
    geminiEmbeddingModel: status.embeddingModel,
    embeddingDimension: status.embeddingDimension,
    pineconeApiKey: process.env.PINECONE_API_KEY!.trim(),
    pineconeIndexName: process.env.PINECONE_INDEX_NAME!.trim(),
    pineconeHost: process.env.PINECONE_HOST?.trim() || undefined,
  };
}

