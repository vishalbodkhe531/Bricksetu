"use client";

import React from "react";
import Link from "next/link";
import { CheckCircle2, Coins, Tractor, Truck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Column } from "@/components/ui/data-table/data-table";
import type { BrickDelivery } from "@/features/transport/types/transport.types";
import { formatINR } from "@/features/transport/utils/brick-delivery-calculations";

interface BrickDeliveryColumnActions {
  canWrite: boolean;
  onRecordPayment: (delivery: BrickDelivery) => void;
  onMarkDelivered: (delivery: BrickDelivery) => void;
}

export function getBrickDeliveryColumns(
  actions: BrickDeliveryColumnActions,
): Column<BrickDelivery>[] {
  return [
    {
      accessorKey: "customer_name",
      header: "Customer & Site / ग्राहक",
      cell: ({ row }) => {
        const d = row.original;
        return (
          <Link
            href={`/transport/deliveries/${d.id}`}
            className="group block space-y-0.5 max-w-[200px]"
          >
            <p className="text-xs font-semibold text-foreground truncate group-hover:text-primary group-hover:underline">
              {d.customer_name}
            </p>
            <p className="text-[10px] text-muted-foreground truncate">
              {d.delivery_address}
              {d.customer_phone ? ` • ${d.customer_phone}` : ""}
            </p>
          </Link>
        );
      },
    },
    {
      accessorKey: "delivery_date",
      header: "Date / Trip #",
      cell: ({ row }) => {
        const d = row.original;
        return (
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-foreground">
              {d.delivery_date}
            </p>
            <p className="text-[10px] font-mono text-muted-foreground">
              {d.delivery_number}
            </p>
          </div>
        );
      },
    },
    {
      accessorKey: "batch_number",
      header: "Bhatti / भट्टी",
      cell: ({ row }) => {
        const d = row.original;
        return (
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-foreground">
              {d.batch_number}
            </p>
            {d.brick_type_name && (
              <p className="text-[10px] text-muted-foreground">
                {d.brick_type_name}
              </p>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "transport_mode",
      header: "Vehicle / वाहन",
      cell: ({ row }) => {
        const d = row.original;
        const isOwn = d.transport_mode === "OWN_TRACTOR";
        const vehicleLabel = isOwn
          ? d.vehicle_registration || "Our Tractor"
          : d.customer_vehicle_number || "Customer Vehicle";

        return (
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5">
              {isOwn ? (
                <Tractor className="h-3.5 w-3.5 text-primary shrink-0" />
              ) : (
                <Truck className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              )}
              <span className="text-xs font-medium text-foreground">
                {vehicleLabel}
              </span>
            </div>
            <p className="text-[10px] text-muted-foreground">
              {isOwn ? "Our Tractor" : "Customer Vehicle"}
              {d.driver_name ? ` • ${d.driver_name}` : ""}
              {isOwn && d.driver_rate > 0
                ? ` • Rate: ${formatINR(d.driver_rate)}`
                : ""}
            </p>
          </div>
        );
      },
    },
    {
      accessorKey: "total_bricks",
      header: "Bricks & Rate / विटा",
      cell: ({ row }) => {
        const d = row.original;
        return (
          <div className="space-y-0.5">
            <p className="text-xs font-bold font-mono text-foreground">
              {d.total_bricks.toLocaleString("en-IN")}
            </p>
            <p className="text-[10px] text-muted-foreground font-mono">
              @ {formatINR(d.decided_rate)}{" "}
              {d.rate_unit === "PER_1000" ? "/ 1,000" : "/ brick"}
            </p>
          </div>
        );
      },
    },
    {
      accessorKey: "decided_amount",
      header: "Payment Summary / हिशोब",
      cell: ({ row }) => {
        const d = row.original;
        return (
          <div className="space-y-0.5 font-mono text-xs">
            <p className="font-bold text-foreground">
              {formatINR(d.decided_amount)}
            </p>
            <p className="text-[10px] text-emerald-600 dark:text-emerald-400">
              Recd: {formatINR(d.received_amount)}
            </p>
            {d.balance_amount > 0 ? (
              <p className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold">
                Bal: {formatINR(d.balance_amount)}
              </p>
            ) : (
              <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                Paid in full
              </p>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        const status = row.original.status;
        const variant =
          status === "DELIVERED"
            ? "success"
            : status === "CANCELLED"
              ? "destructive"
              : "info";
        return <Badge variant={variant}>{status}</Badge>;
      },
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => {
        const d = row.original;
        if (!actions.canWrite) return null;
        return (
          <div className="flex items-center gap-1.5">
            {d.balance_amount > 0 && d.status !== "CANCELLED" && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => actions.onRecordPayment(d)}
                className="h-7 px-2 text-[11px]"
                title="Record payment received"
              >
                <Coins className="h-3 w-3 text-amber-500" /> Pay
              </Button>
            )}
            {d.status === "DISPATCHED" && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => actions.onMarkDelivered(d)}
                className="h-7 px-2 text-[11px] text-emerald-600 hover:text-emerald-700"
                title="Mark as Delivered"
              >
                <CheckCircle2 className="h-3 w-3" /> Delivered
              </Button>
            )}
          </div>
        );
      },
    },
  ];
}

