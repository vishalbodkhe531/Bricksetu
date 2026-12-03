import type {
  AiAgentStatus,
  AiSyncResult,
  ChatConversation,
  KnowledgeDomain,
  MessageFeedback,
  RagQueryRequest,
  RagQueryResponse,
} from "../types/ai-agent.types";

export class AiApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, unknown> | null;

  constructor(
    message: string,
    status: number,
    code: string = "AI_API_ERROR",
    details?: Record<string, unknown> | null,
  ) {
    super(message);
    this.name = "AiApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new AiApiClientError(
      data?.error || `Request failed with status ${res.status}`,
      res.status,
      data?.code || "AI_API_ERROR",
      data?.details ?? null,
    );
  }
  return data as T;
}

export const aiAgentApi = {
  async getStatus(signal?: AbortSignal): Promise<AiAgentStatus> {
    const res = await fetch("/api/ai-agent/status", {
      method: "GET",
      cache: "no-store",
      signal,
    });
    return parseJsonResponse<AiAgentStatus>(res);
  },

  async queryAgent(
    request: RagQueryRequest,
    signal?: AbortSignal,
  ): Promise<RagQueryResponse> {
    const res = await fetch("/api/ai-agent/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal,
    });
    return parseJsonResponse<RagQueryResponse>(res);
  },

  async syncIndex(
    domain: KnowledgeDomain = "all",
    signal?: AbortSignal,
  ): Promise<AiSyncResult> {
    const res = await fetch("/api/ai-agent/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ domain }),
      signal,
    });
    return parseJsonResponse<AiSyncResult>(res);
  },

  async listConversations(signal?: AbortSignal): Promise<{
    conversations: ChatConversation[];
    storageReady: boolean;
  }> {
    const res = await fetch("/api/ai-agent/conversations", {
      method: "GET",
      cache: "no-store",
      signal,
    });
    return parseJsonResponse<{
      conversations: ChatConversation[];
      storageReady: boolean;
    }>(res);
  },

  async createConversation(
    domain: KnowledgeDomain = "all",
    title?: string,
  ): Promise<{ conversation: ChatConversation | null }> {
    const res = await fetch("/api/ai-agent/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ domain, title }),
    });
    return parseJsonResponse<{ conversation: ChatConversation | null }>(res);
  },

  async updateConversation(
    id: string,
    payload: { pinned?: boolean; title?: string; domain?: KnowledgeDomain },
  ): Promise<void> {
    const res = await fetch(`/api/ai-agent/conversations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    await parseJsonResponse(res);
  },

  async deleteConversation(id: string): Promise<void> {
    const res = await fetch(`/api/ai-agent/conversations/${id}`, {
      method: "DELETE",
    });
    await parseJsonResponse(res);
  },

  async setMessageFeedback(
    messageId: string,
    feedback: MessageFeedback,
  ): Promise<void> {
    const res = await fetch(`/api/ai-agent/messages/${messageId}/feedback`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ feedback }),
    });
    await parseJsonResponse(res);
  },
};
