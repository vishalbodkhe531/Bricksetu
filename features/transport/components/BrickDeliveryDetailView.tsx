"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Coins,
  Factory,
  FileText,
  IndianRupee,
  MapPin,
  PackageCheck,
  Phone,
  RefreshCw,
  Tractor,
  Truck,
  User,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { KPIGrid, type KPICardItem } from "@/features/workers/components/KPICard";
import type { BrickDelivery } from "@/features/transport/types/transport.types";
import { formatINR } from "@/features/transport/utils/brick-delivery-calculations";

interface BrickDeliveryDetailViewProps {
  delivery: BrickDelivery;
  canWrite: boolean;
  isRefetching: boolean;
  onRefresh: () => void;
  onOpenPayment: () => void;
  onMarkDelivered: () => void;
  isUpdatingStatus: boolean;
}

interface DetailTileProps {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
  className?: string;
}

function DetailTile({ label, value, mono = false, className = "" }: DetailTileProps) {
  return (
    <div className={`space-y-0.5 p-2.5 bg-muted/20 rounded-md border border-border ${className}`}>
      <span className="text-[10px] font-semibold text-muted-foreground uppercase block">
        {label}
      </span>
      <div
        className={`text-xs font-semibold text-foreground ${mono ? "font-mono" : ""}`}
      >
        {value}
      </div>
    </div>
  );
}

export function BrickDeliveryDetailView({
  delivery,
  canWrite,
  isRefetching,
  onRefresh,
  onOpenPayment,
  onMarkDelivered,
  isUpdatingStatus,
}: BrickDeliveryDetailViewProps) {
  const isOwnTractor = delivery.transport_mode === "OWN_TRACTOR";
  const perBrickCost =
    delivery.rate_unit === "PER_1000"
      ? Number((delivery.decided_rate / 1000).toFixed(4))
      : delivery.decided_rate;

  const statusVariant =
    delivery.status === "DELIVERED"
      ? "success"
      : delivery.status === "CANCELLED"
        ? "destructive"
        : "info";

  const paymentStatusBadge =
    delivery.balance_amount <= 0
      ? { label: "Paid in Full / पूर्ण जमा", variant: "success" as const }
      : delivery.received_amount > 0
        ? { label: "Partial Advance / काही जमा", variant: "warning" as const }
        : { label: "Pending / येणे बाकी", variant: "secondary" as const };

  const initials = delivery.customer_name
    ? delivery.customer_name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .substring(0, 2)
        .toUpperCase()
    : "BD";

  const kpiItems: KPICardItem[] = [
    {
      id: "total_bricks",
      label: "Total Bricks Delivered",
      value: delivery.total_bricks.toLocaleString("en-IN"),
      subtext: `@ ${formatINR(delivery.decided_rate)} / 1,000 (₹${perBrickCost}/brick)`,
      icon: PackageCheck,
      iconColor: "text-primary",
    },
    {
      id: "decided_amount",
      label: "Decided Total Amount",
      value: formatINR(delivery.decided_amount),
      subtext: "Agreed bill value",
      icon: Wallet,
      iconColor: "text-primary",
    },
    {
      id: "received_amount",
      label: "Received Till Now",
      value: formatINR(delivery.received_amount),
      valueColor: "text-emerald-600 dark:text-emerald-400",
      subtext: `Advance: ${formatINR(delivery.advance_amount)}`,
      icon: CheckCircle2,
      iconColor: "text-emerald-500",
    },
    {
      id: "balance_amount",
      label: "Balance Receivable",
      value: formatINR(delivery.balance_amount),
      valueColor:
        delivery.balance_amount > 0
          ? "text-amber-600 dark:text-amber-400"
          : "text-emerald-600 dark:text-emerald-400",
      subtext:
        delivery.balance_amount > 0 ? "Pending collection" : "Paid in full",
      icon: IndianRupee,
      iconColor: "text-amber-500",
    },
  ];

  return (
    <div className="space-y-4">
      {/* Top Identity Header Card */}
      <div className="rounded-lg border border-border bg-card p-4 shadow-xs relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/transport">
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-xs">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold shadow-xs border border-border">
              {initials}
            </div>

            <div className="space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base font-bold tracking-tight text-foreground">
                  {delivery.customer_name}
                </h1>
                <Badge variant={statusVariant} className="text-[10px] py-0 px-1.5">
                  {delivery.status}
                </Badge>
                <Badge variant="outline" className="text-[10px] py-0 px-1.5 font-mono">
                  {delivery.delivery_number}
                </Badge>
              </div>

              <div className="flex items-center gap-3 text-[11px] text-muted-foreground flex-wrap">
                <span className="flex items-center gap-1 font-medium">
                  <Calendar className="h-3 w-3 text-primary" />
                  {delivery.delivery_date}
                </span>
                <span className="flex items-center gap-1 font-medium">
                  <Factory className="h-3 w-3 text-primary" />
                  {delivery.batch_number}
                  {delivery.brick_type_name ? ` (${delivery.brick_type_name})` : ""}
                </span>
                {delivery.customer_phone && (
                  <a
                    href={`tel:${delivery.customer_phone}`}
                    className="flex items-center gap-1 font-mono hover:text-primary"
                  >
                    <Phone className="h-3 w-3 text-primary" />
                    {delivery.customer_phone}
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto shrink-0 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRefresh}
              disabled={isRefetching}
              className="rounded-full h-8 px-3 text-[11px] font-semibold gap-1.5 justify-center"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefetching ? "animate-spin" : ""}`} />{" "}
              Refresh
            </Button>

            {canWrite && delivery.balance_amount > 0 && delivery.status !== "CANCELLED" && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenPayment}
                className="rounded-full h-8 px-3 text-[11px] font-semibold gap-1.5 justify-center"
              >
                <Coins className="h-3.5 w-3.5 text-amber-500" /> Record Payment
              </Button>
            )}

            {canWrite && delivery.status === "DISPATCHED" && (
              <Button
                type="button"
                size="sm"
                onClick={onMarkDelivered}
                disabled={isUpdatingStatus}
                className="rounded-full h-8 px-3 text-[11px] font-semibold gap-1.5 justify-center"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />{" "}
                {isUpdatingStatus ? "Updating..." : "Mark Delivered"}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <KPIGrid items={kpiItems} columns={4} />

      {/* Full Trip Details Card */}
      <div className="rounded-lg border border-border bg-card p-4 shadow-xs space-y-5">
        <div className="flex items-center justify-between border-b border-border pb-2.5">
          <h2 className="text-xs font-bold text-foreground uppercase tracking-wider">
            Brick Delivery Trip Details / वीट पोहोच तपशील
          </h2>
          <Badge variant={paymentStatusBadge.variant}>{paymentStatusBadge.label}</Badge>
        </div>

        {/* 1. Dispatch & Bhatti Source */}
        <div className="space-y-2">
          <h3 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
            <Factory className="h-3 w-3 text-primary" /> 1. Dispatch &amp; Bhatti
            Source / भट्टी व दिनांक
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
            <DetailTile label="Trip Number" value={delivery.delivery_number} mono />
            <DetailTile label="Delivery Date / दिनांक" value={delivery.delivery_date} mono />
            <DetailTile
              label="Bhatti / भट्टी"
              value={
                delivery.brick_type_name
                  ? `${delivery.batch_number} (${delivery.brick_type_name})`
                  : delivery.batch_number
              }
            />
            <DetailTile
              label="Created By"
              value={delivery.created_by_name || "System"}
            />
          </div>
        </div>

        {/* 2. Transport Mode & Driver */}
        <div className="space-y-2 pt-3 border-t border-border">
          <h3 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
            {isOwnTractor ? (
              <Tractor className="h-3 w-3 text-primary" />
            ) : (
              <Truck className="h-3 w-3 text-primary" />
            )}{" "}
            2. Transport &amp; Driver Details / वाहन तपशील
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            <DetailTile
              label="Transport Mode / वाहतूक प्रकार"
              value={
                isOwnTractor
                  ? "Our Tractor / स्वतःचा ट्रॅक्टर"
                  : "Customer Vehicle / ग्राहकाचे वाहन"
              }
            />
            {isOwnTractor ? (
              <>
                <DetailTile
                  label="Driver Name / ड्रायव्हरचे नाव"
                  value={delivery.driver_name || "Not specified"}
                />
                <DetailTile
                  label="Driver Rate / ड्रायव्हर भाडे"
                  value={
                    delivery.driver_rate > 0
                      ? formatINR(delivery.driver_rate)
                      : "₹0"
                  }
                  mono
                />
              </>
            ) : (
              <>
                <DetailTile
                  label="Customer Vehicle No. / गाडी नंबर"
                  value={delivery.customer_vehicle_number || "Not provided"}
                  mono
                />
                <DetailTile
                  label="Driver Name / ड्रायव्हरचे नाव"
                  value={delivery.driver_name || "Not specified"}
                />
              </>
            )}
          </div>
        </div>

        {/* 3. Customer & Delivery Site */}
        <div className="space-y-2 pt-3 border-t border-border">
          <h3 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
            <User className="h-3 w-3 text-primary" /> 3. Customer &amp; Delivery
            Site / ग्राहक व ठिकाण
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
            <DetailTile label="Customer Name / ग्राहकाचे नाव" value={delivery.customer_name} />
            <DetailTile
              label="Phone Number / मोबाईल नंबर"
              value={
                delivery.customer_phone ? (
                  <a
                    href={`tel:${delivery.customer_phone}`}
                    className="hover:text-primary hover:underline"
                  >
                    {delivery.customer_phone}
                  </a>
                ) : (
                  "Not provided"
                )
              }
              mono
            />
            <DetailTile
              label="Delivery Site / पोहोचवण्याचे ठिकाण"
              value={
                <span className="flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-muted-foreground shrink-0" />
                  {delivery.delivery_address}
                </span>
              }
              className="md:col-span-2"
            />
          </div>
        </div>

        {/* 4. Bricks, Rate & Payment */}
        <div className="space-y-2 pt-3 border-t border-border">
          <h3 className="text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider flex items-center gap-1">
            <Coins className="h-3 w-3" /> 4. Bricks Quantity, Rate &amp; Payment /
            विटा, दर व हिशोब
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
            <DetailTile
              label="Total Delivered Bricks / एकूण विटा"
              value={delivery.total_bricks.toLocaleString("en-IN")}
              mono
            />
            <DetailTile
              label={
                delivery.rate_unit === "PER_1000"
                  ? "Rate per 1,000 Bricks / दर"
                  : "Rate per Brick / दर"
              }
              value={formatINR(delivery.decided_rate)}
              mono
            />
            <DetailTile
              label="1 Brick Cost / १ विटेचा दर"
              value={`₹ ${perBrickCost}`}
              mono
            />
            <DetailTile
              label="Decided Total Amount / ठरलेली रक्कम"
              value={formatINR(delivery.decided_amount)}
              mono
            />
            <DetailTile
              label="Advance Payment / आगाऊ जमा"
              value={formatINR(delivery.advance_amount)}
              mono
            />
            <DetailTile
              label="Payment Mode / पेमेंट पद्धत"
              value={delivery.payment_mode || "—"}
            />
            <DetailTile
              label="Receipt / UPI Reference"
              value={delivery.payment_reference || "—"}
              mono
            />
            <DetailTile
              label="Received Till Now / आतापर्यंत जमा"
              value={
                <span className="text-emerald-600 dark:text-emerald-400">
                  {formatINR(delivery.received_amount)}
                </span>
              }
              mono
            />
          </div>
        </div>

        {/* 5. Notes & Remarks */}
        <div className="space-y-2 pt-3 border-t border-border">
          <h3 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
            <FileText className="h-3 w-3 text-primary" /> 5. Notes &amp; Remarks /
            इतर नोंद
          </h3>
          <div className="p-3 bg-muted/20 rounded-md border border-border text-xs text-foreground">
            {delivery.notes || (
              <span className="text-muted-foreground">No notes recorded.</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

