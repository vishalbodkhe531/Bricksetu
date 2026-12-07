"use client";

import React, { useState } from "react";
import { Truck } from "lucide-react";
import {
  TransportTabs,
  type TransportTabType,
} from "@/features/transport/components/TransportTabs";
import { BrickDeliveriesTab } from "@/features/transport/components/tabs/BrickDeliveriesTab";
import { SoilTripsTab } from "@/features/transport/components/tabs/SoilTripsTab";

export default function TransportPage() {
  const [activeTab, setActiveTab] =
    useState<TransportTabType>("brick_dispatches");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Truck className="h-6 w-6 text-primary" /> Transport &amp; Fleet
            Vehicles
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Vehicle fleet management and driver registrations for material
            inward &amp; dispatches
          </p>
        </div>
      </div>

      {/* Transport Operations Tabs */}
      <div>
        <TransportTabs activeTab={activeTab} onSelectTab={setActiveTab} />
        {activeTab === "brick_dispatches" ? (
          <BrickDeliveriesTab />
        ) : (
          <SoilTripsTab />
        )}
      </div>
    </div>
  );
}
