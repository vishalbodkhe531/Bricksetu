"use client";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Coins,
  PackageCheck,
  Plus,
  Truck,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table/data-table";
import { usePermissions } from "@/features/auth/hooks/usePermissions";
import {
  useBrickDeliveries,
  useUpdateDeliveryStatus,
} from "@/features/transport/hooks/useTransport";
import type { BrickDelivery } from "@/features/transport/types/transport.types";
import { formatINR } from "@/features/transport/utils/brick-delivery-calculations";
import { RecordDeliveryPaymentModal } from "../RecordDeliveryPaymentModal";
import { getBrickDeliveryColumns } from "../columns/brick-delivery-columns";

export function BrickDeliveriesTab() {
  const { profile, canManageTransport, canManageInventory } = usePermissions();
  const orgId = profile?.organization_id ?? "";
  const canWrite = canManageTransport || canManageInventory;

  const {
    data: deliveries = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useBrickDeliveries(orgId);
  const updateStatus = useUpdateDeliveryStatus(orgId);

  const [paymentDelivery, setPaymentDelivery] = useState<BrickDelivery | null>(
    null,
  );

  const summary = useMemo(() => {
    return deliveries.reduce(
      (acc, d) => {
        if (d.status !== "CANCELLED") {
          acc.totalTrips += 1;
          acc.totalBricks += d.total_bricks;
          acc.totalDecided += d.decided_amount;
          acc.totalReceived += d.received_amount;
          acc.totalBalance += d.balance_amount;
        }
        return acc;
      },
      {
        totalTrips: 0,
        totalBricks: 0,
        totalDecided: 0,
        totalReceived: 0,
        totalBalance: 0,
      },
    );
  }, [deliveries]);

  const handleMarkDelivered = useCallback(
    (delivery: BrickDelivery) => {
      updateStatus.mutate(
        { deliveryId: delivery.id, status: "DELIVERED" },
        {
          onSuccess: () => {
            toast.success(`${delivery.delivery_number} marked as Delivered`);
          },
          onError: (err: unknown) => {
            const apiErr = err as {
              response?: { data?: { error?: string } };
              message?: string;
            };
            toast.error(
              apiErr?.response?.data?.error ||
                apiErr?.message ||
                "Failed to update status",
            );
          },
        },
      );
    },
    [updateStatus],
  );

  const columns = useMemo(
    () =>
      getBrickDeliveryColumns({
        canWrite,
        onRecordPayment: (delivery) => setPaymentDelivery(delivery),
        onMarkDelivered: handleMarkDelivered,
      }),
    [canWrite, handleMarkDelivered],
  );

  return (
    <>
      <Card className="rounded-t-none border-t-0 shadow-xs">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border">
          <div>
            <CardTitle className="flex items-center gap-2 text-base font-bold">
              <PackageCheck className="h-4 w-4 text-primary" />
              Brick Deliveries / पक्क्या विटा पोहोचवल्या
            </CardTitle>
            <CardDescription className="text-xs mt-1">
              Manage brick delivery trips from production Bhattis to customer
              sites, track vehicles, decided rates, and received payments.
            </CardDescription>
          </div>

          {canWrite && (
            <Link href="/transport/deliveries/new">
              <Button size="sm">
                <Plus className="h-4 w-4" /> Create Brick Delivery Trip
              </Button>
            </Link>
          )}
        </CardHeader>

        <CardContent className="pt-4 space-y-4">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-lg border border-border bg-muted/20 p-3">
              <p className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                <Truck className="h-3.5 w-3.5 text-primary" /> Total Trips /
                ट्रिप्स
              </p>
              <p className="text-lg font-bold text-foreground mt-0.5 font-mono">
                {summary.totalTrips}
              </p>
              <p className="text-[10px] text-muted-foreground">
                {summary.totalBricks.toLocaleString("en-IN")} total bricks
              </p>
            </div>

            <div className="rounded-lg border border-border bg-muted/20 p-3">
              <p className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                <Wallet className="h-3.5 w-3.5 text-primary" /> Decided Value
              </p>
              <p className="text-lg font-bold text-foreground mt-0.5 font-mono">
                {formatINR(summary.totalDecided)}
              </p>
              <p className="text-[10px] text-muted-foreground">
                Total agreed bill value
              </p>
            </div>

            <div className="rounded-lg border border-border bg-muted/20 p-3">
              <p className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />{" "}
                Received Till Now
              </p>
              <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 font-mono">
                {formatINR(summary.totalReceived)}
              </p>
              <p className="text-[10px] text-muted-foreground">
                Advance + follow-up payments
              </p>
            </div>

            <div className="rounded-lg border border-border bg-muted/20 p-3">
              <p className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                <Coins className="h-3.5 w-3.5 text-amber-500" /> Pending
                Receivable
              </p>
              <p className="text-lg font-bold text-amber-600 dark:text-amber-400 mt-0.5 font-mono">
                {formatINR(summary.totalBalance)}
              </p>
              <p className="text-[10px] text-muted-foreground">
                Remaining balance to collect
              </p>
            </div>
          </div>

          {/* Error State */}
          {isError && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 flex items-center justify-between gap-3 text-xs text-destructive">
              <span>
                {(error as Error)?.message ||
                  "Failed to load brick deliveries."}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => refetch()}
                className="h-7 text-xs"
              >
                Retry
              </Button>
            </div>
          )}

          {/* DataTable */}
          <DataTable
            columns={columns}
            data={deliveries}
            loading={isLoading}
            searchPlaceholder="Search by customer, site, Bhatti, or trip #..."
            showExport={false}
          />
        </CardContent>
      </Card>

      <RecordDeliveryPaymentModal
        delivery={paymentDelivery}
        onClose={() => setPaymentDelivery(null)}
        orgId={orgId}
      />
    </>
  );
}
