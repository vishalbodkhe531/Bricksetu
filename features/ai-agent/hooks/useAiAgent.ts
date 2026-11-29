"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { aiAgentApi } from "../api/ai-agent.api";
import {
  INITIAL_CONVERSATIONS,
  RAG_THINKING_STEPS,
} from "../constants/ai-agent.constants";
import type {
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
  const [thinkingStepIndex, setThinkingStepIndex] = useState(0);

  const hasLoadedStorageRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Restore saved conversations after mount without blocking initial hydration
  useEffect(() => {
    const timer = window.setTimeout(() => {
      hasLoadedStorageRef.current = true;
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
        // Ignore corrupt storage and keep default conversations
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  // Persist conversation updates once initial restore has run
  useEffect(() => {
    if (!hasLoadedStorageRef.current) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
    } catch {
      // Ignore quota errors
    }
  }, [conversations]);

  // Cycle RAG thinking status messages while waiting for a response
  useEffect(() => {
    if (!isGenerating) return;

    const interval = window.setInterval(() => {
      setThinkingStepIndex((prev) => (prev + 1) % RAG_THINKING_STEPS.length);
    }, 450);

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
    (domain: KnowledgeDomain = activeDomain) => {
      if (isGenerating) {
        abortControllerRef.current?.abort();
        setIsGenerating(false);
      }
      const fresh = createEmptyConversation(domain);
      setConversations((prev) => [fresh, ...prev]);
      setActiveConversationId(fresh.id);
      setActiveDomain(domain);
    },
    [activeDomain, isGenerating],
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
    },
    [activeConversationId],
  );

  const togglePinConversation = useCallback((id: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c)),
    );
  }, []);

  const stopGenerating = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsGenerating(false);
  }, []);

  const runAssistantReply = useCallback(
    async (
      conversationId: string,
      promptText: string,
      domain: KnowledgeDomain,
      historyMessages: ChatMessage[],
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

        const assistantMessage: ChatMessage = {
          id: createId("msg"),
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
          prev.map((conv) =>
            conv.id === conversationId
              ? {
                  ...conv,
                  updatedAt: assistantMessage.createdAt,
                  messages: [...conv.messages, assistantMessage],
                }
              : conv,
          ),
        );
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }

        const errorMessage: ChatMessage = {
          id: createId("msg"),
          role: "assistant",
          content:
            "Unable to retrieve an answer right now. Please try your question again.",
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
      );
    },
    [activeConversation, activeDomain, isGenerating, runAssistantReply],
  );

  const regenerateLastResponse = useCallback(async () => {
    if (!activeConversation || isGenerating) return;
    const messages = activeConversation.messages;
    if (messages.length === 0) return;

    // Find the last user message and truncate any assistant reply after it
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
    );
  }, [activeConversation, isGenerating, runAssistantReply]);

  const setMessageFeedback = useCallback(
    (messageId: string, feedback: MessageFeedback) => {
      if (!activeConversation) return;
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === activeConversation.id
            ? {
                ...conv,
                messages: conv.messages.map((msg) =>
                  msg.id === messageId
                    ? {
                        ...msg,
                        feedback: msg.feedback === feedback ? null : feedback,
                      }
                    : msg,
                ),
              }
            : conv,
        ),
      );
    },
    [activeConversation],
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
    thinkingStep: RAG_THINKING_STEPS[thinkingStepIndex],
    selectConversation,
    createNewChat,
    deleteConversation,
    togglePinConversation,
    sendMessage,
    stopGenerating,
    regenerateLastResponse,
    setMessageFeedback,
  };
}

