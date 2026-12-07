"use client";

import React from "react";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface TransportTabPlaceholderProps {
  title: string;
  description: string;
  actionLabel: string;
  emptyTitle: string;
  plannedColumns: readonly string[];
  icon: React.ComponentType<{ className?: string }>;
}

export function TransportTabPlaceholder({
  title,
  description,
  actionLabel,
  emptyTitle,
  plannedColumns,
  icon: Icon,
}: TransportTabPlaceholderProps) {
  return (
    <Card className="rounded-t-none border-t-0 shadow-xs">
      <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border">
        <div>
          <CardTitle className="flex items-center gap-2 text-base font-bold">
            <Icon className="h-4 w-4 text-primary" />
            {title}
            <Badge variant="outline">Planned Structure</Badge>
          </CardTitle>
          <CardDescription className="text-xs mt-1">
            {description}
          </CardDescription>
        </div>
        <Button size="sm" disabled title="Coming soon">
          <Plus className="h-4 w-4" /> {actionLabel}
        </Button>
      </CardHeader>

      <CardContent className="pt-4 space-y-4">
        <div className="rounded-lg border border-dashed border-border bg-muted/20 p-6 text-center space-y-3">
          <p className="text-sm font-medium text-foreground">{emptyTitle}</p>
          <p className="text-xs text-muted-foreground max-w-xl mx-auto">
            Planned columns for this tab:
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {plannedColumns.map((column) => (
              <Badge key={column} variant="secondary">
                {column}
              </Badge>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

