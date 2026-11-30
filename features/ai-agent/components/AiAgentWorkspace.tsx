"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  History,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { usePermissions } from "@/features/auth/hooks/usePermissions";
import { useAiAgent } from "../hooks/useAiAgent";
import { AiChatComposer } from "./AiChatComposer";
import { AiConversationSidebar } from "./AiConversationSidebar";
import { AiDomainFilterBar } from "./AiDomainFilterBar";
import { AiMessageBubble, AiThinkingIndicator } from "./AiMessageBubble";
import { AiWelcomeState } from "./AiWelcomeState";

interface AiAgentWorkspaceProps {
  initialIsAdmin?: boolean;
}

export function AiAgentWorkspace({
  initialIsAdmin = true,
}: AiAgentWorkspaceProps) {
  const { profile, roleUpper } = usePermissions();
  const isAdmin = profile?.role
    ? roleUpper === "ADMIN" || roleUpper === "OWNER"
    : initialIsAdmin;

  const {
    conversations,
    activeConversation,
    activeDomain,
    setActiveDomain,
    searchQuery,
    setSearchQuery,
    isGenerating,
    isSyncing,
    agentStatus,
    thinkingStep,
    selectConversation,
    createNewChat,
    deleteConversation,
    togglePinConversation,
    sendMessage,
    stopGenerating,
    regenerateLastResponse,
    setMessageFeedback,
    syncKnowledgeIndex,
  } = useAiAgent();

  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const messages = activeConversation?.messages ?? [];

  // Auto-scroll to latest message when stream updates
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages.length, isGenerating]);

  function handleScroll() {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottom(distanceFromBottom > 140);
  }

  function scrollToBottom() {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg py-16">
        <div className="rounded-2xl border border-border bg-card p-6 text-center shadow-xs space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-bold text-foreground">
            Admin Access Required
          </h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            The BrickSetu AI Agent has access to organization-wide financial,
            worker wage, and operational insights and is restricted to Admin
            accounts.
          </p>
        </div>
      </div>
    );
  }

  let latestAssistantId: string | null = null;
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i].role === "assistant") {
      latestAssistantId = messages[i].id;
      break;
    }
  }

  const isConfigured = agentStatus?.configured ?? false;

  return (
    <div className="flex flex-col gap-3 h-[calc(100vh-6.25rem)] min-h-[540px]">
      {/* Top Page Title & Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Sparkles className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
            BrickSetu AI Agent
            <Badge variant="info" className="text-[10px] font-semibold">
              Gemini + Pinecone RAG
            </Badge>
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Ask anything about kiln batches, worker wages, coal inventory,
            customer dues, or daily operations
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setMobileHistoryOpen(true)}
            className="lg:hidden h-8 text-xs"
          >
            <History className="h-3.5 w-3.5" />
            History
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => createNewChat(activeDomain)}
            className="h-8 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            New Chat
          </Button>
        </div>
      </div>

      {/* Setup Banner when API keys are not yet added to .env */}
      {agentStatus && !agentStatus.configured && (
        <div className="flex items-start gap-2.5 rounded-xl border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-xs text-foreground shrink-0">
          <AlertTriangle className="h-4 w-4 text-warning shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-bold">
              API Keys Required to Activate Live AI Queries
            </p>
            <p className="text-[11px] text-muted-foreground">
              Add{" "}
              <code className="font-mono text-foreground">
                {agentStatus.missingKeys.join(", ")}
              </code>{" "}
              to your <code className="font-mono text-foreground">.env</code>{" "}
              file and restart the server, then click{" "}
              <span className="font-semibold text-foreground">
                Sync Knowledge Index
              </span>
              .
            </p>
          </div>
        </div>
      )}

      {/* Main Split Chat Container */}
      <div className="relative flex flex-1 min-h-0 overflow-hidden rounded-xl border border-border bg-card shadow-xs">
        {/* Desktop Conversation History Sidebar */}
        {desktopSidebarOpen && (
          <aside className="hidden lg:block w-72 shrink-0 border-r border-border">
            <AiConversationSidebar
              conversations={conversations}
              activeConversationId={activeConversation?.id}
              searchQuery={searchQuery}
              agentStatus={agentStatus}
              isSyncing={isSyncing}
              onSearchChange={setSearchQuery}
              onSelectConversation={selectConversation}
              onNewChat={() => createNewChat(activeDomain)}
              onDeleteConversation={deleteConversation}
              onTogglePin={togglePinConversation}
              onSyncIndex={() => syncKnowledgeIndex("all")}
            />
          </aside>
        )}

        {/* Mobile History Slide-over */}
        {mobileHistoryOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div
              className="fixed inset-0 bg-background/80 backdrop-blur-xs"
              onClick={() => setMobileHistoryOpen(false)}
            />
            <div className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] border-r border-border bg-card shadow-lg">
              <AiConversationSidebar
                conversations={conversations}
                activeConversationId={activeConversation?.id}
                searchQuery={searchQuery}
                agentStatus={agentStatus}
                isSyncing={isSyncing}
                onSearchChange={setSearchQuery}
                onSelectConversation={selectConversation}
                onNewChat={() => createNewChat(activeDomain)}
                onDeleteConversation={deleteConversation}
                onTogglePin={togglePinConversation}
                onSyncIndex={() => syncKnowledgeIndex("all")}
                onCloseMobile={() => setMobileHistoryOpen(false)}
              />
            </div>
          </div>
        )}

        {/* Chat Stage */}
        <section className="flex flex-1 flex-col min-w-0 bg-background/40">
          {/* Chat Stage Toolbar */}
          <div className="flex flex-col gap-2 border-b border-border bg-card px-3 sm:px-4 py-2.5 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => setDesktopSidebarOpen((prev) => !prev)}
                  className="hidden lg:inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer shrink-0"
                  title={
                    desktopSidebarOpen
                      ? "Hide conversation history"
                      : "Show conversation history"
                  }
                >
                  {desktopSidebarOpen ? (
                    <PanelLeftClose className="h-3.5 w-3.5" />
                  ) : (
                    <PanelLeftOpen className="h-3.5 w-3.5" />
                  )}
                </button>
                <span className="truncate text-xs font-bold text-foreground">
                  {activeConversation?.title || "New Kiln Inquiry"}
                </span>
              </div>

              <Badge
                variant={isConfigured ? "success" : "warning"}
                className="text-[10px] shrink-0"
              >
                {isConfigured ? "Live RAG Active" : "Keys Pending"}
              </Badge>
            </div>

            <AiDomainFilterBar
              activeDomain={activeDomain}
              onSelectDomain={setActiveDomain}
            />
          </div>

          {/* Scrollable Message Viewport */}
          <div
            ref={scrollContainerRef}
            onScroll={handleScroll}
            className="relative flex-1 overflow-y-auto px-3 sm:px-6 py-5 scrollbar-thin"
          >
            {messages.length === 0 ? (
              <AiWelcomeState
                onSelectPrompt={(prompt, domain) => sendMessage(prompt, domain)}
              />
            ) : (
              <div className="mx-auto max-w-4xl space-y-5">
                {messages.map((msg) => (
                  <AiMessageBubble
                    key={msg.id}
                    message={msg}
                    isLatestAssistant={msg.id === latestAssistantId}
                    isGenerating={isGenerating}
                    onRegenerate={regenerateLastResponse}
                    onFeedback={setMessageFeedback}
                    onSelectFollowUp={(followUp) => sendMessage(followUp)}
                  />
                ))}

                {isGenerating && <AiThinkingIndicator stepText={thinkingStep} />}
              </div>
            )}

            {/* Floating Scroll-to-Bottom Button */}
            {showScrollBottom && (
              <div className="sticky bottom-3 flex justify-center pointer-events-none">
                <button
                  type="button"
                  onClick={scrollToBottom}
                  className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 text-[11px] font-semibold text-foreground shadow-sm hover:border-primary/40 hover:text-primary transition-all cursor-pointer"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                  Latest
                </button>
              </div>
            )}
          </div>

          {/* Prompt Composer */}
          <AiChatComposer
            activeDomain={activeDomain}
            isGenerating={isGenerating}
            isConfigured={isConfigured}
            onSend={(text) => sendMessage(text)}
            onStop={stopGenerating}
          />
        </section>
      </div>
    </div>
  );
}
