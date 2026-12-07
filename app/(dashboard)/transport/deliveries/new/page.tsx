"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { usePermissions } from "@/features/auth/hooks/usePermissions";
import { BrickDeliveryForm } from "@/features/transport/components/BrickDeliveryForm";
import { useCreateBrickDelivery } from "@/features/transport/hooks/useTransport";
import type { CreateBrickDeliveryInput } from "@/features/transport/types/transport.types";

export default function NewBrickDeliveryPage() {
  const router = useRouter();
  const { profile } = usePermissions();
  const orgId = profile?.organization_id ?? "";

  const createBrickDelivery = useCreateBrickDelivery(orgId);

  const handleSubmit = async (data: CreateBrickDeliveryInput) => {
    try {
      const created = await createBrickDelivery.mutateAsync(data);
      toast.success(
        `Brick delivery ${created.delivery_number} saved (${created.total_bricks.toLocaleString("en-IN")} bricks)`,
      );
      router.push("/transport");
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { error?: string } }; message?: string };
      toast.error(
        apiErr?.response?.data?.error || apiErr?.message || "Failed to save brick delivery"
      );
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <BrickDeliveryForm
        orgId={orgId}
        onSubmit={handleSubmit}
        onCancel={() => router.push("/transport")}
        isSubmitting={createBrickDelivery.isPending}
      />
    </div>
  );
}

