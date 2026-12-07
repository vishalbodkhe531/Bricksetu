"use client";

import React, { use, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, Clock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { usePermissions } from "@/features/auth/hooks/usePermissions";
import { BrickDeliveryDetailView } from "@/features/transport/components/BrickDeliveryDetailView";
import { RecordDeliveryPaymentModal } from "@/features/transport/components/RecordDeliveryPaymentModal";
import {
  useBrickDeliveryDetail,
  useUpdateDeliveryStatus,
} from "@/features/transport/hooks/useTransport";

interface BrickDeliveryDetailPageProps {
  params: Promise<{ id: string }>;
}

export default function BrickDeliveryDetailPage({
  params,
}: BrickDeliveryDetailPageProps) {
  const { id } = use(params);
  const { profile, canManageTransport, canManageInventory } = usePermissions();
  const orgId = profile?.organization_id ?? "";
  const canWrite = canManageTransport || canManageInventory;

  const {
    data: delivery,
    isLoading,
    isRefetching,
    refetch,
  } = useBrickDeliveryDetail(id);
  const updateStatus = useUpdateDeliveryStatus(orgId);

  const [showPaymentModal, setShowPaymentModal] = useState(false);

  if (isLoading) {
    return (
      <div className="flex h-48 items-center justify-center">
        <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
          <Clock className="h-4 w-4 animate-spin text-primary" /> Loading brick
          delivery trip...
        </div>
      </div>
    );
  }

  if (!delivery) {
    return (
      <div className="space-y-3">
        <Link href="/transport">
          <Button variant="outline" size="sm" className="gap-1.5 h-8 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Transport
          </Button>
        </Link>
        <div className="p-6 text-center border border-border rounded-lg bg-card">
          <AlertCircle className="h-7 w-7 text-destructive mx-auto mb-2" />
          <h2 className="text-sm font-bold text-foreground">
            Brick Delivery Trip Not Found
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            The requested brick delivery record does not exist or was removed.
          </p>
        </div>
      </div>
    );
  }

  const handleMarkDelivered = () => {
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
  };

  return (
    <div className="space-y-4">
      <BrickDeliveryDetailView
        delivery={delivery}
        canWrite={canWrite}
        isRefetching={isRefetching}
        onRefresh={() => refetch()}
        onOpenPayment={() => setShowPaymentModal(true)}
        onMarkDelivered={handleMarkDelivered}
        isUpdatingStatus={updateStatus.isPending}
      />

      <RecordDeliveryPaymentModal
        delivery={showPaymentModal ? delivery : null}
        onClose={() => setShowPaymentModal(false)}
        orgId={orgId}
      />
    </div>
  );
}

