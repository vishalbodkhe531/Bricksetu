"use client";

import React from "react";
import {
  Boxes,
  Factory,
  Layers,
  Receipt,
  ShoppingCart,
  Truck,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { KNOWLEDGE_DOMAINS } from "../constants/ai-agent.constants";
import type { KnowledgeDomain } from "../types/ai-agent.types";

const DOMAIN_ICONS: Record<KnowledgeDomain, React.ComponentType<{ className?: string }>> = {
  all: Layers,
  production: Factory,
  workers: Users,
  inventory: Boxes,
  sales: ShoppingCart,
  payments: Receipt,
  transport: Truck,
};

interface AiDomainFilterBarProps {
  activeDomain: KnowledgeDomain;
  onSelectDomain: (domain: KnowledgeDomain) => void;
}

export function AiDomainFilterBar({
  activeDomain,
  onSelectDomain,
}: AiDomainFilterBarProps) {
  return (
    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mr-1 shrink-0">
        Scope:
      </span>
      {KNOWLEDGE_DOMAINS.map((domain) => {
        const Icon = DOMAIN_ICONS[domain.id];
        const isActive = activeDomain === domain.id;
        return (
          <button
            key={domain.id}
            type="button"
            onClick={() => onSelectDomain(domain.id)}
            title={domain.description}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0",
              isActive
                ? "border-primary bg-primary text-primary-foreground shadow-xs"
                : "border-border bg-card text-muted-foreground hover:bg-muted/70 hover:text-foreground",
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span>{domain.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
}

