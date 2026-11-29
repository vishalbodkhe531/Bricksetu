"use client";

import React from "react";

interface AiMarkdownContentProps {
  content: string;
}

/**
 * Lightweight markdown formatter for BrickSetu AI Agent replies.
 * Handles headings, bulleted/numbered lists, bold, italic, and inline code
 * without introducing external runtime dependencies.
 */
export function AiMarkdownContent({ content }: AiMarkdownContentProps) {
  const blocks = content.split(/\n{2,}/);

  return (
    <div className="space-y-3 text-[13px] leading-relaxed text-foreground">
      {blocks.map((block, blockIdx) => {
        const lines = block.split("\n").filter((l) => l.trim().length > 0);
        if (lines.length === 0) return null;

        // Heading (### ...)
        if (lines.length === 1 && /^#{1,3}\s+/.test(lines[0])) {
          const text = lines[0].replace(/^#{1,3}\s+/, "");
          return (
            <h4
              key={blockIdx}
              className="text-sm font-bold tracking-tight text-foreground pt-0.5"
            >
              {renderInlineTokens(text)}
            </h4>
          );
        }

        // Unordered list (- or *)
        if (lines.every((l) => /^\s*[-*]\s+/.test(l))) {
          return (
            <ul key={blockIdx} className="space-y-1.5 pl-4 list-disc marker:text-primary">
              {lines.map((line, i) => (
                <li key={i} className="pl-1">
                  {renderInlineTokens(line.replace(/^\s*[-*]\s+/, ""))}
                </li>
              ))}
            </ul>
          );
        }

        // Ordered list (1. 2. ...)
        if (lines.every((l) => /^\s*\d+\.\s+/.test(l))) {
          return (
            <ol key={blockIdx} className="space-y-1.5 pl-4 list-decimal marker:text-primary marker:font-semibold">
              {lines.map((line, i) => (
                <li key={i} className="pl-1">
                  {renderInlineTokens(line.replace(/^\s*\d+\.\s+/, ""))}
                </li>
              ))}
            </ol>
          );
        }

        return (
          <p key={blockIdx} className="whitespace-pre-line">
            {renderInlineTokens(block)}
          </p>
        );
      })}
    </div>
  );
}

function renderInlineTokens(text: string): React.ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={idx} className="italic text-muted-foreground">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-primary"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

