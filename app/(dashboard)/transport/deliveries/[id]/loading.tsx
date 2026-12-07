import React from "react";

export default function BrickDeliveryDetailLoading() {
  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto animate-pulse">
      <div className="h-20 w-full bg-muted rounded-xl" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-20 bg-muted/60 rounded-xl" />
        ))}
      </div>
      <div className="h-80 w-full bg-muted/30 rounded-xl" />
    </div>
  );
}

