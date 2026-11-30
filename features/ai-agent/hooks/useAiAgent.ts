"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { aiAgentApi, AiApiClientError } from "../api/ai-agent.api";
import {
  INITIAL_CONVERSATIONS,
  RAG_THINKING_STEPS,
} from "../constants/ai-agent.constants";
import type {
  AiAgentStatus,
  ChatConversation,
  ChatMessage,
  KnowledgeDomain,
  MessageFeedback,
} from "../types/ai-agent.types";

const STORAGE_KEY = "bricksetu:ai-agent:conversations:v1";

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function buildConversationTitle(query: string): string {
  const cleaned = query.trim().replace(/\s+/g, " ");
  if (!cleaned) return "New Kiln Inquiry";
  return cleaned.length > 44 ? `${cleaned.slice(0, 44)}...` : cleaned;
}

function createEmptyConversation(
  domain: KnowledgeDomain = "all",
): ChatConversation {
  const now = new Date().toISOString();
  return {
    id: createId("conv"),
    title: "New Kiln Inquiry",
    domain,
    createdAt: now,
    updatedAt: now,
    pinned: false,
    messages: [],
  };
}

export function useAiAgent() {
  const [conversations, setConversations] = useState<ChatConversation[]>(
    INITIAL_CONVERSATIONS,
  );
  const [activeConversationId, setActiveConversationId] = useState<string>(
    INITIAL_CONVERSATIONS[0].id,
  );
  const [activeDomain, setActiveDomain] = useState<KnowledgeDomain>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [agentStatus, setAgentStatus] = useState<AiAgentStatus | null>(null);
  const [storageReady, setStorageReady] = useState<boolean>(false);
  const [thinkingStepIndex, setThinkingStepIndex] = useState(0);

  const hasLoadedRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const refreshStatus = useCallback(async (signal?: AbortSignal) => {
    try {
      const status = await aiAgentApi.getStatus(signal);
      setAgentStatus(status);
    } catch {
      // Ignore unauthorized/abort during unmount
    }
  }, []);

  // Load status + persisted DB conversations (falling back to localStorage if DB tables not yet migrated)
  useEffect(() => {
    const controller = new AbortController();

    async function bootstrap() {
      try {
        const [statusResult, convResult] = await Promise.allSettled([
          aiAgentApi.getStatus(controller.signal),
          aiAgentApi.listConversations(controller.signal),
        ]);

        if (controller.signal.aborted) return;

        if (statusResult.status === "fulfilled") {
          setAgentStatus(statusResult.value);
        }

        if (
          convResult.status === "fulfilled" &&
          convResult.value.storageReady
        ) {
          setStorageReady(true);
          hasLoadedRef.current = true;
          if (convResult.value.conversations.length > 0) {
            setConversations(convResult.value.conversations);
            setActiveConversationId(convResult.value.conversations[0].id);
            setActiveDomain(convResult.value.conversations[0].domain ?? "all");
          } else {
            const empty = createEmptyConversation("all");
            setConversations([empty]);
            setActiveConversationId(empty.id);
          }
          return;
        }
      } catch {
        // Fall through to localStorage fallback
      }

      hasLoadedRef.current = true;
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as ChatConversation[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setConversations(parsed);
            setActiveConversationId(parsed[0].id);
            setActiveDomain(parsed[0].domain ?? "all");
          }
        }
      } catch {
        // Ignore corrupt localStorage
      }
    }

    bootstrap();

    return () => {
      controller.abort();
    };
  }, []);

  // Local backup persistence when DB storage is not yet active
  useEffect(() => {
    if (!hasLoadedRef.current || storageReady) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
    } catch {
      // Ignore quota errors
    }
  }, [conversations, storageReady]);

  // Cycle RAG thinking status messages while waiting for a response
  useEffect(() => {
    if (!isGenerating) return;

    const interval = window.setInterval(() => {
      setThinkingStepIndex((prev) => (prev + 1) % RAG_THINKING_STEPS.length);
    }, 650);

    return () => window.clearInterval(interval);
  }, [isGenerating]);

  // Abort any in-flight request on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const activeConversation = useMemo(
    () =>
      conversations.find((c) => c.id === activeConversationId) ??
      conversations[0] ??
      null,
    [conversations, activeConversationId],
  );

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sorted = [...conversations].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) {
        return a.pinned ? -1 : 1;
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

    if (!q) return sorted;
    return sorted.filter(
      (conv) =>
        conv.title.toLowerCase().includes(q) ||
        conv.messages.some((m) => m.content.toLowerCase().includes(q)),
    );
  }, [conversations, searchQuery]);

  const selectConversation = useCallback(
    (id: string) => {
      if (isGenerating) {
        abortControllerRef.current?.abort();
        setIsGenerating(false);
      }
      const target = conversations.find((c) => c.id === id);
      setActiveConversationId(id);
      if (target) {
        setActiveDomain(target.domain);
      }
    },
    [conversations, isGenerating],
  );

  const createNewChat = useCallback(
    async (domain: KnowledgeDomain = activeDomain) => {
      if (isGenerating) {
        abortControllerRef.current?.abort();
        setIsGenerating(false);
      }

      const fresh = createEmptyConversation(domain);
      setConversations((prev) => [fresh, ...prev]);
      setActiveConversationId(fresh.id);
      setActiveDomain(domain);

      if (storageReady) {
        try {
          const { conversation } = await aiAgentApi.createConversation(domain);
          if (conversation) {
            setConversations((prev) =>
              prev.map((c) => (c.id === fresh.id ? conversation : c)),
            );
            setActiveConversationId(conversation.id);
          }
        } catch {
          // Keep optimistic local conversation; /chat will persist it
        }
      }
    },
    [activeDomain, isGenerating, storageReady],
  );

  const deleteConversation = useCallback(
    (id: string) => {
      setConversations((prev) => {
        const remaining = prev.filter((c) => c.id !== id);
        if (remaining.length === 0) {
          const fresh = createEmptyConversation("all");
          setActiveConversationId(fresh.id);
          setActiveDomain("all");
          return [fresh];
        }
        if (id === activeConversationId) {
          setActiveConversationId(remaining[0].id);
          setActiveDomain(remaining[0].domain);
        }
        return remaining;
      });

      if (storageReady) {
        aiAgentApi.deleteConversation(id).catch(() => {});
      }
    },
    [activeConversationId, storageReady],
  );

  const togglePinConversation = useCallback(
    (id: string) => {
      const target = conversations.find((c) => c.id === id);
      const nextPinned = !(target?.pinned ?? false);

      setConversations((prev) =>
        prev.map((c) => (c.id === id ? { ...c, pinned: nextPinned } : c)),
      );

      if (storageReady) {
        aiAgentApi
          .updateConversation(id, { pinned: nextPinned })
          .catch(() => {});
      }
    },
    [conversations, storageReady],
  );

  const stopGenerating = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsGenerating(false);
  }, []);

  const syncKnowledgeIndex = useCallback(
    async (domain: KnowledgeDomain = "all") => {
      if (isSyncing) return;
      setIsSyncing(true);
      try {
        const result = await aiAgentApi.syncIndex(domain);
        toast.success(
          `Synced ${result.totalRecordsIndexed} kiln records to Pinecone`,
        );
        await refreshStatus();
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Failed to sync index";
        toast.error(message);
      } finally {
        setIsSyncing(false);
      }
    },
    [isSyncing, refreshStatus],
  );

  const runAssistantReply = useCallback(
    async (
      conversationId: string,
      promptText: string,
      domain: KnowledgeDomain,
      historyMessages: ChatMessage[],
      optimisticUserMsgId: string,
    ) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setThinkingStepIndex(0);
      setIsGenerating(true);

      try {
        const response = await aiAgentApi.queryAgent(
          {
            conversationId,
            query: promptText,
            domain,
            history: historyMessages.map((m) => ({
              role: m.role,
              content: m.content,
            })),
          },
          controller.signal,
        );

        const resolvedConvId = response.conversationId || conversationId;
        const assistantMessage: ChatMessage = {
          id: response.assistantMessageId || createId("msg"),
          role: "assistant",
          content: response.content,
          createdAt: new Date().toISOString(),
          domain,
          status: "complete",
          metrics: response.metrics,
          citations: response.citations,
          followUps: response.followUps,
          feedback: null,
        };

        setConversations((prev) =>
          prev.map((conv) => {
            if (conv.id !== conversationId) return conv;
            const updatedMessages = conv.messages.map((m) =>
              m.id === optimisticUserMsgId && response.userMessageId
                ? { ...m, id: response.userMessageId }
                : m,
            );
            return {
              ...conv,
              id: resolvedConvId,
              updatedAt: assistantMessage.createdAt,
              messages: [...updatedMessages, assistantMessage],
            };
          }),
        );

        if (resolvedConvId !== conversationId) {
          setActiveConversationId((curr) =>
            curr === conversationId ? resolvedConvId : curr,
          );
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }

        let errorText =
          "Unable to retrieve an answer right now. Please try your question again.";

        if (error instanceof AiApiClientError) {
          errorText = error.message;
        } else if (error instanceof Error && error.message) {
          errorText = error.message;
        }

        const errorMessage: ChatMessage = {
          id: createId("msg"),
          role: "assistant",
          content: errorText,
          createdAt: new Date().toISOString(),
          domain,
          status: "error",
          feedback: null,
        };

        setConversations((prev) =>
          prev.map((conv) =>
            conv.id === conversationId
              ? {
                  ...conv,
                  updatedAt: errorMessage.createdAt,
                  messages: [...conv.messages, errorMessage],
                }
              : conv,
          ),
        );
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
          setIsGenerating(false);
        }
      }
    },
    [],
  );

  const sendMessage = useCallback(
    async (rawText: string, domainOverride?: KnowledgeDomain) => {
      const trimmed = rawText.trim();
      if (!trimmed || isGenerating) return;

      const targetDomain = domainOverride ?? activeDomain;
      if (domainOverride) {
        setActiveDomain(domainOverride);
      }

      const targetConv = activeConversation ?? createEmptyConversation(targetDomain);
      const userMessage: ChatMessage = {
        id: createId("msg"),
        role: "user",
        content: trimmed,
        createdAt: new Date().toISOString(),
        domain: targetDomain,
        status: "complete",
      };

      const nextHistory = [...targetConv.messages, userMessage];

      setConversations((prev) => {
        const exists = prev.some((c) => c.id === targetConv.id);
        const updatedConv: ChatConversation = {
          ...targetConv,
          title:
            targetConv.messages.length === 0
              ? buildConversationTitle(trimmed)
              : targetConv.title,
          domain: targetDomain,
          updatedAt: userMessage.createdAt,
          messages: nextHistory,
        };

        if (!exists) {
          return [updatedConv, ...prev];
        }
        return prev.map((c) => (c.id === targetConv.id ? updatedConv : c));
      });

      await runAssistantReply(
        targetConv.id,
        trimmed,
        targetDomain,
        targetConv.messages,
        userMessage.id,
      );
    },
    [activeConversation, activeDomain, isGenerating, runAssistantReply],
  );

  const regenerateLastResponse = useCallback(async () => {
    if (!activeConversation || isGenerating) return;
    const messages = activeConversation.messages;
    if (messages.length === 0) return;

    let lastUserIndex = -1;
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === "user") {
        lastUserIndex = i;
        break;
      }
    }
    if (lastUserIndex === -1) return;

    const lastUserMessage = messages[lastUserIndex];
    const keptMessages = messages.slice(0, lastUserIndex + 1);

    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id ? { ...c, messages: keptMessages } : c,
      ),
    );

    await runAssistantReply(
      activeConversation.id,
      lastUserMessage.content,
      lastUserMessage.domain,
      keptMessages.slice(0, -1),
      lastUserMessage.id,
    );
  }, [activeConversation, isGenerating, runAssistantReply]);

  const setMessageFeedback = useCallback(
    (messageId: string, feedback: MessageFeedback) => {
      if (!activeConversation) return;
      const targetMsg = activeConversation.messages.find(
        (m) => m.id === messageId,
      );
      const nextFeedback =
        targetMsg?.feedback === feedback ? null : feedback;

      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === activeConversation.id
            ? {
                ...conv,
                messages: conv.messages.map((msg) =>
                  msg.id === messageId
                    ? { ...msg, feedback: nextFeedback }
                    : msg,
                ),
              }
            : conv,
        ),
      );

      if (storageReady) {
        aiAgentApi.setMessageFeedback(messageId, nextFeedback).catch(() => {});
      }
    },
    [activeConversation, storageReady],
  );

  return {
    conversations: filteredConversations,
    totalConversations: conversations.length,
    activeConversation,
    activeDomain,
    setActiveDomain,
    searchQuery,
    setSearchQuery,
    isGenerating,
    isSyncing,
    agentStatus,
    thinkingStep: RAG_THINKING_STEPS[thinkingStepIndex],
    selectConversation,
    createNewChat,
    deleteConversation,
    togglePinConversation,
    sendMessage,
    stopGenerating,
    regenerateLastResponse,
    setMessageFeedback,
    syncKnowledgeIndex,
  };
}
