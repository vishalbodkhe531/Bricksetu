"use client";

import React from "react";
import { PackageCheck, Route } from "lucide-react";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";

export type TransportTabType = "brick_dispatches" | "soil_trips";

interface TransportTabsProps {
  activeTab: TransportTabType;
  onSelectTab: (tab: TransportTabType) => void;
}

const TRANSPORT_TABS: Array<{
  id: TransportTabType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "brick_dispatches",
    label: "Brick Deliveries / पक्क्या विटा पोहोचवल्या",
    icon: PackageCheck,
  },
  {
    id: "soil_trips",
    label: "Soil & Material Trips / माती ट्रिप्स",
    icon: Route,
  },
];

export function TransportTabs({
  activeTab,
  onSelectTab,
}: TransportTabsProps) {
  return (
    <div className="border-b border-border bg-card rounded-t-xl px-2 pt-2 flex gap-1 overflow-x-auto shadow-xs">
      <TabsList className="bg-transparent p-0 gap-1 h-auto flex flex-nowrap border-b-0">
        {TRANSPORT_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <TabsTrigger
              key={tab.id}
              value={tab.id}
              active={isActive}
              onClick={() => onSelectTab(tab.id)}
              className={`px-3.5 py-2 text-xs font-bold transition-all border-b-2 rounded-t-lg rounded-b-none shrink-0 flex items-center gap-1.5 ${
                isActive
                  ? "border-primary text-primary bg-primary/10"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </TabsTrigger>
          );
        })}
      </TabsList>
    </div>
  );
}

