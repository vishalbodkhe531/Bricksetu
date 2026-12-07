"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormattedNumberInput } from "@/components/ui/formatted-number-input";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useRecordDeliveryPayment } from "@/features/transport/hooks/useTransport";
import type {
  BrickDelivery,
  DeliveryPaymentMode,
} from "@/features/transport/types/transport.types";
import { formatINR } from "@/features/transport/utils/brick-delivery-calculations";

interface RecordDeliveryPaymentModalProps {
  delivery: BrickDelivery | null;
  onClose: () => void;
  orgId: string;
}

export function RecordDeliveryPaymentModal({
  delivery,
  onClose,
  orgId,
}: RecordDeliveryPaymentModalProps) {
  const recordPayment = useRecordDeliveryPayment(orgId);

  const [amount, setAmount] = useState<string>("");
  const [paymentMode, setPaymentMode] = useState<DeliveryPaymentMode>("CASH");
  const [paymentDate, setPaymentDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [referenceNumber, setReferenceNumber] = useState("");
  const [notes, setNotes] = useState("");

  if (!delivery) return null;

  const numericAmount = Number(amount || 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!numericAmount || numericAmount <= 0) {
      toast.error("Please enter a valid payment amount");
      return;
    }
    if (numericAmount > delivery.balance_amount) {
      toast.error(
        `Amount cannot exceed pending balance (${formatINR(delivery.balance_amount)})`,
      );
      return;
    }

    recordPayment.mutate(
      {
        deliveryId: delivery.id,
        input: {
          amount: numericAmount,
          payment_mode: paymentMode,
          payment_date: paymentDate,
          reference_number: referenceNumber || null,
          notes: notes || null,
        },
      },
      {
        onSuccess: () => {
          toast.success(
            `Payment of ${formatINR(numericAmount)} recorded for ${delivery.customer_name}`,
          );
          setAmount("");
          setReferenceNumber("");
          setNotes("");
          onClose();
        },
        onError: (err: unknown) => {
          const apiErr = err as { response?: { data?: { error?: string } }; message?: string };
          toast.error(
            apiErr?.response?.data?.error ||
              apiErr?.message ||
              "Failed to record payment",
          );
        },
      },
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-card border border-border rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div>
            <h3 className="text-base font-bold text-foreground">
              Record Delivery Payment / जमा नोंदवा
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {delivery.customer_name} • {delivery.delivery_number}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground rounded p-1"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/40 border border-border p-3 text-center">
          <div>
            <p className="text-[10px] text-muted-foreground">Decided</p>
            <p className="text-xs font-bold font-mono">
              {formatINR(delivery.decided_amount)}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-muted-foreground">Received</p>
            <p className="text-xs font-bold font-mono text-emerald-600 dark:text-emerald-400">
              {formatINR(delivery.received_amount)}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-muted-foreground">Balance</p>
            <p className="text-xs font-bold font-mono text-amber-600 dark:text-amber-400">
              {formatINR(delivery.balance_amount)}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-semibold text-muted-foreground">
                Amount Received (₹) *
              </label>
              <button
                type="button"
                onClick={() => setAmount(String(delivery.balance_amount))}
                className="text-[10px] font-semibold text-primary hover:underline cursor-pointer"
              >
                Fill full balance
              </button>
            </div>
            <FormattedNumberInput
              allowDecimal
              value={amount}
              onChange={setAmount}
              placeholder="e.g. 5,000"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
                Payment Date *
              </label>
              <Input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
                Payment Mode
              </label>
              <Select
                value={paymentMode}
                onValueChange={(v) => setPaymentMode(v as DeliveryPaymentMode)}
                options={[
                  { value: "CASH", label: "Cash / रोख" },
                  { value: "UPI", label: "UPI" },
                  { value: "BANK", label: "Bank Transfer" },
                  { value: "CHEQUE", label: "Cheque" },
                ]}
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
              Reference / Receipt No.
            </label>
            <Input
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              placeholder="Optional UPI / receipt ref"
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
              Notes
            </label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional payment note"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={recordPayment.isPending}>
              {recordPayment.isPending ? "Recording..." : "Save Payment"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

