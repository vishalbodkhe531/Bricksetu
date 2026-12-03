import { Type, type Schema } from "@google/genai";
import { generateStructuredResponse } from "@/lib/ai/gemini";
import {
  searchKnowledgeItems,
  type KnowledgeSearchMatch,
} from "@/lib/ai/pinecone";
import type {
  ChatMetricHighlight,
  CitationSource,
  RagQueryRequest,
  RagQueryResponse,
} from "../types/ai-agent.types";
import { collectLiveKilnContext } from "./ai-tools.service";

interface GeminiRagOutput {
  answerMarkdown: string;
  metrics?: Array<{
    label: string;
    value: string;
    tone?: "default" | "success" | "warning" | "destructive" | "info";
  }>;
  followUps?: string[];
}

const RAG_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    answerMarkdown: {
      type: Type.STRING,
      description:
        "Clear, well-structured markdown answer grounded strictly in the provided BrickSetu data.",
    },
    metrics: {
      type: Type.ARRAY,
      description:
        "Up to 4 concise KPI metric highlights extracted directly from the retrieved context.",
      items: {
        type: Type.OBJECT,
        properties: {
          label: { type: Type.STRING },
          value: { type: Type.STRING },
          tone: {
            type: Type.STRING,
            enum: ["default", "success", "warning", "destructive", "info"],
          },
        },
        required: ["label", "value"],
      },
    },
    followUps: {
      type: Type.ARRAY,
      description: "2 to 3 helpful follow-up questions the admin can ask next.",
      items: { type: Type.STRING },
    },
  },
  required: ["answerMarkdown"],
};

const SYSTEM_INSTRUCTION = `You are BrickSetu AI Agent, the operations assistant for a Brick Kiln (ईंट भट्टी) Management System.
Rules you MUST follow:
1. Answer ONLY using facts, numbers, names, and statuses present in the LIVE DATABASE SNAPSHOT or PINECONE RETRIEVED RECORDS below.
2. NEVER invent, estimate, or extrapolate counts, brick quantities, ₹ amounts, or dates. If a record or figure is missing, state clearly what is not present.
3. Always format Indian Rupee amounts with the ₹ symbol as given.
4. Keep responses concise, executive-friendly, and formatted with clean Markdown headings and bullet lists.
5. Understand brick kiln terms naturally (e.g., भट्टी / kiln, पथाई / moulding, पेशगी / worker advance, अव्वल / Grade A).
6. For metrics, include at most 4 crisp highlights strictly grounded in the retrieved context.`;

function mapVectorCitations(matches: KnowledgeSearchMatch[]): CitationSource[] {
  const seen = new Set<string>();
  const citations: CitationSource[] = [];

  for (const match of matches) {
    const meta = match.metadata;
    if (!meta || seen.has(match.id)) continue;
    seen.add(match.id);

    citations.push({
      id: match.id,
      title: meta.title || "Kiln Record",
      module: meta.module || "production",
      namespace: meta.namespace_label || "bricksetu",
      recordRef: meta.record_ref || "Pinecone Search",
      snippet: meta.snippet || "",
      score: Math.round((match.score ?? 0) * 100) / 100,
      href: meta.href || "/dashboard",
    });
  }

  return citations.slice(0, 4);
}

export async function executeHybridRagQuery(params: {
  businessUnitId: string;
  businessUnitName?: string;
  request: RagQueryRequest;
  signal?: AbortSignal;
}): Promise<RagQueryResponse & { conversationId?: string; messageId?: string }> {
  const { businessUnitId, request, signal } = params;

  // Run Pinecone semantic retrieval + live Prisma DB snapshot in parallel
  const [vectorMatches, liveContext] = await Promise.all([
    searchKnowledgeItems({
      businessUnitId,
      query: request.query,
      module: request.domain,
      topK: 6,
    }).catch((err) => {
      console.warn(
        "[AI RAG] Pinecone search degraded to live DB context:",
        err instanceof Error ? err.message : err,
      );
      return [] as KnowledgeSearchMatch[];
    }),
    collectLiveKilnContext(businessUnitId, request.query, request.domain),
  ]);

  // Keep conversation history compact (last 6 messages) to conserve free-tier tokens
  const compactHistory = request.history
    .slice(-6)
    .map(
      (h) =>
        `${h.role === "user" ? "Admin" : "Assistant"}: ${h.content.replace(/\s+/g, " ").slice(0, 450)}`,
    )
    .join("\n");

  const vectorContextText =
    vectorMatches.length > 0
      ? vectorMatches
          .map(
            (m, i) =>
              `[${i + 1}] (${m.metadata.module}, score ${m.score.toFixed(2)}) ${m.metadata.title}: ${m.metadata.snippet}`,
          )
          .join("\n")
      : "No semantic records retrieved from Pinecone yet (admin may run Sync Knowledge Index).";

  const assembledPrompt = [
    `Selected Scope: ${request.domain}`,
    compactHistory ? `Recent Conversation:\n${compactHistory}` : "",
    `LIVE DATABASE SNAPSHOT (Exact current figures):\n${liveContext.summaryText}`,
    `PINECONE RETRIEVED RECORDS:\n${vectorContextText}`,
    `ADMIN QUESTION:\n${request.query.trim()}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  // Single-pass structured Gemini call (saves free-tier RPM & TPM quota)
  const llmOutput = await generateStructuredResponse<GeminiRagOutput>({
    systemInstruction: SYSTEM_INSTRUCTION,
    prompt: assembledPrompt,
    responseSchema: RAG_RESPONSE_SCHEMA,
    temperature: 0.15,
    maxOutputTokens: 1200,
    signal,
  });

  const vectorCitations = mapVectorCitations(vectorMatches);
  const citations =
    vectorCitations.length > 0 ? vectorCitations : liveContext.fallbackCitations;

  const metrics: ChatMetricHighlight[] | undefined =
    llmOutput.metrics && llmOutput.metrics.length > 0
      ? llmOutput.metrics.slice(0, 4)
      : undefined;

  const followUps: string[] | undefined =
    llmOutput.followUps && llmOutput.followUps.length > 0
      ? llmOutput.followUps.slice(0, 3)
      : undefined;

  return {
    content: llmOutput.answerMarkdown,
    metrics,
    citations,
    followUps,
  };
}
