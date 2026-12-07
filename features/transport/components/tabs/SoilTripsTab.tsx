"use client";

import React from "react";
import { Route } from "lucide-react";
import { TransportTabPlaceholder } from "./TransportTabPlaceholder";

const PLANNED_COLUMNS = [
  "Date / दिनांक",
  "Vehicle & Driver / गाडी व ड्रायव्हर",
  "Source / माती ठिकाण",
  "Material / माती प्रकार",
  "Trips / Volume (Brass)",
  "Trip Cost / भाडे व डिझेल",
  "Notes / नोंद",
] as const;

export function SoilTripsTab() {
  return (
    <TransportTabPlaceholder
      title="Soil & Material Trips / माती ट्रिप्स"
      description="Track inbound soil and raw-material haulage trips from excavation sites to the brickyard, including trip count, volume, and haulage cost."
      actionLabel="Log Soil Trip"
      emptyTitle="Soil & Material Trips log structure is ready for implementation"
      plannedColumns={PLANNED_COLUMNS}
      icon={Route}
    />
  );
}
