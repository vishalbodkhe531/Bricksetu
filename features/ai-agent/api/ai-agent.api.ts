import { generatePreviewRagResponse } from "../services/ai-agent-preview.service";
import type { RagQueryRequest, RagQueryResponse } from "../types/ai-agent.types";

/**
 * Frontend API adapter for the AI Agent module.
 *
 * Currently runs in frontend-only preview mode (`generatePreviewRagResponse`)
 * until the RAG + Pinecone backend endpoint (`/api/ai-agent/chat`) is built.
 * Swap this implementation with a real `fetch('/api/ai-agent/chat', ...)` call
 * (or SSE stream) when backend integration begins — UI components and hooks
 * require zero structural changes.
 */
export const aiAgentApi = {
  async queryAgent(
    request: RagQueryRequest,
    signal?: AbortSignal,
  ): Promise<RagQueryResponse> {
    // Simulate realistic RAG retrieval latency in preview mode while honoring cancellation
    await new Promise<void>((resolve, reject) => {
      if (signal?.aborted) {
        reject(new DOMException("Aborted", "AbortError"));
        return;
      }

      const timer = setTimeout(() => {
        signal?.removeEventListener("abort", onAbort);
        resolve();
      }, 900);

      function onAbort() {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      }

      signal?.addEventListener("abort", onAbort, { once: true });
    });

    return generatePreviewRagResponse(request);
  },
};

