"use client";

import React from "react";
import { ArrowUpRight, Flame, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { QUICK_PROMPT_TEMPLATES } from "../constants/ai-agent.constants";
import type { KnowledgeDomain } from "../types/ai-agent.types";

interface AiWelcomeStateProps {
  onSelectPrompt: (prompt: string, domain: KnowledgeDomain) => void;
}

export function AiWelcomeState({ onSelectPrompt }: AiWelcomeStateProps) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-center justify-center py-6 px-2 sm:px-4">
      {/* Kiln AI Hero */}
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 border border-primary/25 text-primary shadow-xs mb-3">
        <div className="relative">
          <Flame className="h-6 w-6" />
          <Sparkles className="h-3 w-3 absolute -top-1 -right-1.5 text-primary" />
        </div>
      </div>

      <h2 className="text-lg sm:text-xl font-bold tracking-tight text-foreground text-center">
        Ask BrickSetu AI Agent Anything
      </h2>
      <p className="mt-1.5 max-w-xl text-center text-xs text-muted-foreground leading-relaxed">
        Get instant answers on active kiln batches, daily moulding output, worker
        Peshgi advances, coal reserves, pending customer dues, and transport
        dispatches.
      </p>

      {/* Starter Prompt Grid */}
      <div className="mt-6 grid w-full grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {QUICK_PROMPT_TEMPLATES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectPrompt(item.prompt, item.domain)}
            className="group flex flex-col justify-between rounded-xl border border-border bg-card p-3.5 text-left shadow-2xs transition-all hover:border-primary/40 hover:bg-muted/30 cursor-pointer"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Badge
                  variant="secondary"
                  className="text-[10px] px-1.5 py-0 font-semibold"
                >
                  {item.badge}
                </Badge>
                <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
              </div>
              <div className="text-xs font-bold text-foreground">
                {item.title}
              </div>
              <p className="text-[11px] text-muted-foreground line-clamp-2 leading-snug">
                {item.prompt}
              </p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

