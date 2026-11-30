"use client";

import React from "react";
import {
  Database,
  MessageSquare,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { KNOWLEDGE_DOMAINS } from "../constants/ai-agent.constants";
import { useIsClient } from "../hooks/useIsClient";
import type { AiAgentStatus, ChatConversation } from "../types/ai-agent.types";

interface AiConversationSidebarProps {
  conversations: ChatConversation[];
  activeConversationId?: string;
  searchQuery: string;
  agentStatus: AiAgentStatus | null;
  isSyncing: boolean;
  onSearchChange: (value: string) => void;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onDeleteConversation: (id: string) => void;
  onTogglePin: (id: string) => void;
  onSyncIndex: () => void;
  onCloseMobile?: () => void;
}

function formatRelativeTime(isoString: string): string {
  const diffMs = Date.now() - new Date(isoString).getTime();
  const diffMins = Math.max(1, Math.floor(diffMs / 60000));
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

export function AiConversationSidebar({
  conversations,
  activeConversationId,
  searchQuery,
  agentStatus,
  isSyncing,
  onSearchChange,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
  onTogglePin,
  onSyncIndex,
  onCloseMobile,
}: AiConversationSidebarProps) {
  const isClient = useIsClient();
  const indexedModules = KNOWLEDGE_DOMAINS.filter((d) => d.id !== "all");
  const isConfigured = agentStatus?.configured ?? false;

  return (
    <div className="flex h-full flex-col bg-card">
      {/* Top Action */}
      <div className="p-3.5 border-b border-border space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Conversations
          </span>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              size="sm"
              onClick={() => {
                onNewChat();
                onCloseMobile?.();
              }}
              className="h-7 px-2.5 text-[11px] rounded-lg"
            >
              <Plus className="h-3.5 w-3.5" />
              New Chat
            </Button>
            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                className="lg:hidden rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label="Close history"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div className="relative">
          <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search kiln chats..."
            className="h-8 pl-8 pr-3 text-xs bg-muted/40"
          />
        </div>
      </div>

      {/* Chat List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1 scrollbar-thin">
        {conversations.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <MessageSquare className="h-6 w-6 text-muted-foreground/50 mx-auto mb-2" />
            <p className="text-xs font-medium text-muted-foreground">
              No matching conversations
            </p>
          </div>
        ) : (
          conversations.map((conv) => {
            const isActive = conv.id === activeConversationId;
            return (
              <div
                key={conv.id}
                onClick={() => {
                  onSelectConversation(conv.id);
                  onCloseMobile?.();
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectConversation(conv.id);
                    onCloseMobile?.();
                  }
                }}
                className={cn(
                  "group relative flex flex-col gap-1 rounded-lg border px-2.5 py-2 text-left transition-all cursor-pointer",
                  isActive
                    ? "border-primary/40 bg-primary/10 text-foreground"
                    : "border-transparent hover:border-border hover:bg-muted/50 text-muted-foreground hover:text-foreground",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {conv.pinned && (
                      <Pin className="h-3 w-3 text-primary shrink-0 fill-primary/20" />
                    )}
                    <span className="truncate text-xs font-semibold text-foreground">
                      {conv.title}
                    </span>
                  </div>

                  {/* Quick Hover Actions */}
                  <div
                    className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onTogglePin(conv.id)}
                      title={conv.pinned ? "Unpin chat" : "Pin chat"}
                      className={cn(
                        "rounded p-1 hover:bg-background transition-colors cursor-pointer",
                        conv.pinned
                          ? "text-primary"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <Pin className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteConversation(conv.id)}
                      title="Delete chat"
                      className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                  <span className="capitalize">
                    {conv.domain === "all" ? "All Modules" : conv.domain} •{" "}
                    {conv.messages.length} msgs
                  </span>
                  <span>
                    {isClient ? formatRelativeTime(conv.updatedAt) : ""}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* RAG / Pinecone Knowledge Index Status Card */}
      <div className="border-t border-border p-3 bg-muted/25 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Database className="h-3.5 w-3.5 text-primary" />
            <span className="text-[11px] font-bold text-foreground">
              RAG Knowledge Index
            </span>
          </div>
          <Badge
            variant={isConfigured ? "success" : "warning"}
            className="text-[9px] px-1.5 py-0"
          >
            {isConfigured
              ? `${agentStatus?.totalVectorCount ?? 0} vectors`
              : "Setup Needed"}
          </Badge>
        </div>

        <p className="text-[10px] leading-snug text-muted-foreground">
          {agentStatus?.lastSync
            ? `Last synced ${isClient ? formatRelativeTime(agentStatus.lastSync.syncedAt) : ""} (${agentStatus.lastSync.recordsIndexed} records)`
            : "Sync BrickSetu records into Pinecone for semantic retrieval."}
        </p>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={!isConfigured || isSyncing}
          onClick={onSyncIndex}
          className="w-full h-7 text-[11px] rounded-lg"
        >
          <RefreshCw
            className={cn("h-3 w-3", isSyncing && "animate-spin")}
          />
          {isSyncing ? "Syncing Pinecone..." : "Sync Knowledge Index"}
        </Button>

        <div className="flex flex-wrap gap-1 pt-0.5">
          {indexedModules.map((mod) => (
            <span
              key={mod.id}
              className="inline-flex items-center gap-1 rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[9px] text-muted-foreground"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-primary/70" />
              {mod.namespace}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
