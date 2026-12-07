import React from "react";

export default function NewBrickDeliveryLoading() {
  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-pulse">
      <div className="bg-card border border-border rounded-xl p-6 space-y-5">
        <div className="space-y-1.5 border-b border-border pb-4">
          <div className="h-6 w-64 bg-muted rounded" />
          <div className="h-3 w-80 bg-muted rounded" />
        </div>
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="h-9 bg-muted rounded-md" />
            <div className="h-9 bg-muted rounded-md" />
            <div className="h-9 bg-muted rounded-md" />
          </div>
        ))}
        <div className="flex justify-end gap-2 pt-3 border-t border-border">
          <div className="h-9 w-20 bg-muted rounded-md" />
          <div className="h-9 w-40 bg-muted rounded-md" />
        </div>
      </div>
    </div>
  );
}

