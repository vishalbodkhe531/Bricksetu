import React from "react";

export default function AiAgentLoading() {
  return (
    <div className="flex flex-col gap-3 h-[calc(100vh-6.25rem)] min-h-[540px] animate-pulse">
      {/* Header skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="space-y-1.5">
          <div className="h-7 w-56 bg-muted rounded-md" />
          <div className="h-3 w-80 bg-muted rounded" />
        </div>
        <div className="h-8 w-24 bg-muted rounded-xl" />
      </div>

      {/* Main chat container skeleton */}
      <div className="flex flex-1 min-h-0 overflow-hidden rounded-xl border border-border bg-card">
        {/* Conversation sidebar skeleton */}
        <div className="hidden lg:flex w-72 shrink-0 flex-col border-r border-border p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="h-3 w-24 bg-muted rounded" />
            <div className="h-7 w-20 bg-muted rounded-lg" />
          </div>
          <div className="h-8 w-full bg-muted rounded-lg" />
          <div className="space-y-2 pt-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-12 w-full bg-muted/70 rounded-lg" />
            ))}
          </div>
        </div>

        {/* Chat stage skeleton */}
        <div className="flex flex-1 flex-col">
          <div className="border-b border-border p-3.5 space-y-2.5">
            <div className="h-4 w-48 bg-muted rounded" />
            <div className="flex gap-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-7 w-20 bg-muted rounded-lg" />
              ))}
            </div>
          </div>

          <div className="flex-1 p-6 space-y-4">
            <div className="ml-auto h-12 w-64 bg-muted rounded-2xl" />
            <div className="h-40 w-3/4 bg-muted/70 rounded-2xl" />
          </div>

          <div className="border-t border-border p-4">
            <div className="h-20 w-full max-w-4xl mx-auto bg-muted/60 rounded-2xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

