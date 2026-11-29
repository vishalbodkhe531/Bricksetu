"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Database,
  ExternalLink,
  Flame,
  RotateCcw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useIsClient } from "../hooks/useIsClient";
import type { ChatMessage, MessageFeedback } from "../types/ai-agent.types";
import { AiMarkdownContent } from "./AiMarkdownContent";

interface AiMessageBubbleProps {
  message: ChatMessage;
  isLatestAssistant?: boolean;
  isGenerating?: boolean;
  onRegenerate?: () => void;
  onFeedback?: (messageId: string, feedback: MessageFeedback) => void;
  onSelectFollowUp?: (prompt: string) => void;
}

function formatMessageTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function AiMessageBubble({
  message,
  isLatestAssistant = false,
  isGenerating = false,
  onRegenerate,
  onFeedback,
  onSelectFollowUp,
}: AiMessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const [showCitations, setShowCitations] = useState(true);
  const isClient = useIsClient();

  const isUser = message.role === "user";
  const formattedTime = isClient ? formatMessageTime(message.createdAt) : "";

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      toast.success("Response copied");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Unable to copy text");
    }
  }

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] sm:max-w-[75%] space-y-1">
          <div className="rounded-2xl rounded-tr-sm bg-primary px-4 py-2.5 text-[13px] font-medium leading-relaxed text-primary-foreground shadow-xs">
            {message.content}
          </div>
          <div className="flex items-center justify-end gap-2 px-1 text-[10px] text-muted-foreground">
            {message.domain !== "all" && (
              <span className="capitalize font-semibold text-primary">
                {message.domain}
              </span>
            )}
            <span>{formattedTime}</span>
          </div>
        </div>
      </div>
    );
  }

  const citations = message.citations ?? [];
  const metrics = message.metrics ?? [];
  const followUps = message.followUps ?? [];

  return (
    <div className="flex items-start gap-2.5 sm:gap-3">
      {/* Assistant Avatar */}
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary shadow-2xs">
        <Flame className="h-4 w-4" />
      </div>

      {/* Assistant Content Card */}
      <div className="min-w-0 flex-1 space-y-2.5">
        <div
          className={cn(
            "rounded-2xl rounded-tl-sm border bg-card p-4 shadow-xs space-y-3.5",
            message.status === "error"
              ? "border-destructive/40 bg-destructive/5"
              : "border-border",
          )}
        >
          {/* Card Header */}
          <div className="flex items-center justify-between gap-2 border-b border-border/70 pb-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-foreground">
                BrickSetu AI Agent
              </span>
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 gap-1">
                <Sparkles className="h-2.5 w-2.5 text-primary" />
                RAG Context
              </Badge>
            </div>
            <span className="text-[10px] text-muted-foreground">
              {formattedTime}
            </span>
          </div>

          {/* Inline Metric Highlights */}
          {metrics.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {metrics.map((metric, idx) => (
                <div
                  key={idx}
                  className="inline-flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-2.5 py-1 text-[11px]"
                >
                  <span className="text-muted-foreground font-medium">
                    {metric.label}:
                  </span>
                  <Badge
                    variant={metric.tone ?? "default"}
                    className="text-[10px] px-1.5 py-0"
                  >
                    {metric.value}
                  </Badge>
                </div>
              ))}
            </div>
          )}

          {/* Formatted Assistant Body */}
          <AiMarkdownContent content={message.content} />

          {/* Retrieved Pinecone / App Citations */}
          {citations.length > 0 && (
            <div className="rounded-xl border border-border bg-muted/25 p-2.5 space-y-2">
              <button
                type="button"
                onClick={() => setShowCitations((prev) => !prev)}
                className="flex w-full items-center justify-between text-[11px] font-bold text-foreground cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Database className="h-3.5 w-3.5 text-primary" />
                  Retrieved Sources ({citations.length})
                </span>
                {showCitations ? (
                  <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                )}
              </button>

              {showCitations && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {citations.map((cit) => (
                    <Link
                      key={cit.id}
                      href={cit.href}
                      className="group flex flex-col justify-between gap-1 rounded-lg border border-border bg-card p-2.5 transition-colors hover:border-primary/40 hover:bg-accent/40"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[11px] font-bold text-foreground group-hover:text-primary transition-colors">
                          {cit.title}
                        </span>
                        <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground group-hover:text-primary" />
                      </div>
                      <p className="text-[10px] text-muted-foreground line-clamp-2 leading-snug">
                        {cit.snippet}
                      </p>
                      <div className="flex items-center justify-between pt-1 text-[10px] font-mono text-muted-foreground">
                        <span>{cit.recordRef}</span>
                        <span className="text-primary font-semibold">
                          score {cit.score.toFixed(2)}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Action Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/60">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                title="Copy response"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-success" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>

              {isLatestAssistant && onRegenerate && (
                <button
                  type="button"
                  onClick={onRegenerate}
                  disabled={isGenerating}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50 transition-colors cursor-pointer"
                  title="Regenerate response"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Regenerate</span>
                </button>
              )}
            </div>

            {onFeedback && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onFeedback(message.id, "up")}
                  aria-label="Helpful response"
                  className={cn(
                    "rounded-md p-1 transition-colors cursor-pointer",
                    message.feedback === "up"
                      ? "bg-success/15 text-success"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onFeedback(message.id, "down")}
                  aria-label="Needs improvement"
                  className={cn(
                    "rounded-md p-1 transition-colors cursor-pointer",
                    message.feedback === "down"
                      ? "bg-destructive/15 text-destructive"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <ThumbsDown className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Follow-up Suggestions */}
        {isLatestAssistant && followUps.length > 0 && !isGenerating && onSelectFollowUp && (
          <div className="flex flex-wrap items-center gap-1.5 pl-1">
            <span className="text-[10px] font-semibold text-muted-foreground mr-0.5">
              Follow up:
            </span>
            {followUps.map((followUp, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectFollowUp(followUp)}
                className="rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-primary/40 hover:bg-primary/5 hover:text-primary transition-colors cursor-pointer text-left"
              >
                {followUp}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function AiThinkingIndicator({ stepText }: { stepText: string }) {
  return (
    <div className="flex items-start gap-2.5 sm:gap-3">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
        <Flame className="h-4 w-4 animate-pulse" />
      </div>
      <div className="rounded-2xl rounded-tl-sm border border-border bg-card px-4 py-3 shadow-xs">
        <div className="flex items-center gap-2.5">
          <span className="flex gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce [animation-delay:-0.3s]" />
            <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce [animation-delay:-0.15s]" />
            <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce" />
          </span>
          <span className="text-xs font-medium text-muted-foreground">
            {stepText}
          </span>
        </div>
      </div>
    </div>
  );
}
