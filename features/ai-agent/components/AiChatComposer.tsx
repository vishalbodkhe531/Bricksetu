"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowUp, CornerDownLeft, Sparkles, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { KNOWLEDGE_DOMAINS } from "../constants/ai-agent.constants";
import type { KnowledgeDomain } from "../types/ai-agent.types";

interface AiChatComposerProps {
  activeDomain: KnowledgeDomain;
  isGenerating: boolean;
  isConfigured?: boolean;
  onSend: (message: string) => void;
  onStop: () => void;
}

export function AiChatComposer({
  activeDomain,
  isGenerating,
  isConfigured = true,
  onSend,
  onStop,
}: AiChatComposerProps) {
  const [input, setInput] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const currentDomainMeta =
    KNOWLEDGE_DOMAINS.find((d) => d.id === activeDomain) ?? KNOWLEDGE_DOMAINS[0];

  // Auto-resize textarea height cleanly up to 160px
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  function handleSubmit() {
    const trimmed = input.trim();
    if (!trimmed || isGenerating) return;
    onSend(trimmed);
    setInput("");
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  }

  return (
    <div className="border-t border-border bg-card/95 p-3 sm:p-4">
      <div className="mx-auto max-w-4xl space-y-2">
        <div className="rounded-2xl border border-border bg-background p-2.5 shadow-xs focus-within:border-primary/60 focus-within:ring-1 focus-within:ring-primary/30 transition-all">
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`Ask anything about ${currentDomainMeta.label.toLowerCase()} (e.g., active batches, worker Peshgi, coal stock, pending dues)...`}
            className="w-full resize-none bg-transparent px-2 py-1.5 text-[13px] text-foreground placeholder:text-muted-foreground/70 focus:outline-none max-h-40"
          />

          <div className="mt-1.5 flex items-center justify-between gap-2 pt-1.5 border-t border-border/50 px-1">
            <div className="flex items-center gap-2 min-w-0">
              <Badge
                variant="secondary"
                className="text-[10px] font-semibold gap-1 shrink-0"
              >
                <Sparkles className="h-2.5 w-2.5 text-primary" />
                {currentDomainMeta.shortLabel}
              </Badge>
              <span className="hidden sm:inline-flex items-center gap-1 text-[10px] text-muted-foreground truncate">
                <CornerDownLeft className="h-3 w-3" />
                Enter to send • Shift+Enter for new line
              </span>
            </div>

            {isGenerating ? (
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={onStop}
                className="h-8 px-3 rounded-xl text-xs shrink-0"
              >
                <Square className="h-3 w-3 fill-current" />
                Stop
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={handleSubmit}
                disabled={!input.trim()}
                className="h-8 px-3.5 rounded-xl text-xs shrink-0"
              >
                <span>Ask AI</span>
                <ArrowUp className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>

        <p className="text-center text-[10px] text-muted-foreground">
          {isConfigured
            ? "Grounded on live BrickSetu records via Gemini & Pinecone RAG."
            : "Configure GEMINI_API_KEY, PINECONE_API_KEY & PINECONE_INDEX_NAME in .env to enable live AI responses."}
        </p>
      </div>
    </div>
  );
}

