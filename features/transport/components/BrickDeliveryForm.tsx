"use client";

import React from "react";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeft,
  Calculator,
  CheckCircle2,
  Coins,
  Factory,
  FileText,
  MapPin,
  Phone,
  Tractor,
  Truck,
  User,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { FormattedNumberInput } from "@/components/ui/formatted-number-input";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

import { useProductionBatches } from "@/features/production/hooks/useProduction";
import { createBrickDeliverySchema } from "../schemas/brick-delivery.schema";
import type {
  CreateBrickDeliveryInput,
  DeliveryPaymentMode,
  TransportMode,
} from "../types/transport.types";
import {
  calculateDeliveryFinancials,
  formatINR,
} from "../utils/brick-delivery-calculations";

interface BrickDeliveryFormProps {
  orgId: string;
  onSubmit: (data: CreateBrickDeliveryInput) => Promise<void>;
  onCancel?: () => void;
  isSubmitting?: boolean;
}

const BRICK_QTY_PRESETS = [1000, 2000, 5000, 10000] as const;

const PAYMENT_MODE_OPTIONS: Array<{ value: DeliveryPaymentMode; label: string }> = [
  { value: "CASH", label: "Cash / रोख" },
  { value: "UPI", label: "UPI / PhonePe / GPay" },
  { value: "BANK", label: "Bank Transfer / बँक" },
  { value: "CHEQUE", label: "Cheque / चेक" },
];

function toNumericInputValue(val: unknown): string | number {
  return typeof val === "number" || typeof val === "string" ? val : "";
}

type BrickDeliveryFormValues = z.input<typeof createBrickDeliverySchema>;

export function BrickDeliveryForm({
  orgId,
  onSubmit,
  onCancel,
  isSubmitting = false,
}: BrickDeliveryFormProps) {
  const { data: batches = [], isLoading: loadingBatches } =
    useProductionBatches(orgId);

  const form = useForm<BrickDeliveryFormValues, unknown, CreateBrickDeliveryInput>({
    resolver: zodResolver(createBrickDeliverySchema),
    defaultValues: {
      delivery_date: new Date().toISOString().split("T")[0],
      batch_id: "",
      transport_mode: "OWN_TRACTOR" as TransportMode,
      vehicle_id: null,
      customer_vehicle_number: "",
      driver_name: "",
      driver_rate: 0,
      customer_name: "",
      customer_phone: "",
      delivery_address: "",
      total_bricks: "",
      rate_unit: "PER_1000",
      decided_rate: "",
      advance_amount: 0,
      payment_mode: "CASH" as DeliveryPaymentMode,
      payment_reference: "",
      status: "DISPATCHED",
      notes: "",
    },
  });

  const transportMode = useWatch({
    control: form.control,
    name: "transport_mode",
  }) as TransportMode;
  const totalBricks = Number(
    useWatch({ control: form.control, name: "total_bricks" }) || 0
  );
  const decidedRate = Number(
    useWatch({ control: form.control, name: "decided_rate" }) || 0
  );
  const advanceAmount = Number(
    useWatch({ control: form.control, name: "advance_amount" }) || 0
  );

  const perBrickCost =
    decidedRate > 0 ? Number((decidedRate / 1000).toFixed(4)) : 0;

  const financials = calculateDeliveryFinancials({
    totalBricks,
    decidedRate,
    rateUnit: "PER_1000",
    receivedAmount: advanceAmount,
  });

  const batchOptions = batches.map((b) => {
    const brickLabel = b.brick_type?.name ? ` — ${b.brick_type.name}` : "";
    const firedLabel =
      b.fired_good_quantity > 0
        ? ` (Fired: ${b.fired_good_quantity.toLocaleString("en-IN")})`
        : ` (${b.stage})`;
    return {
      value: b.id,
      label: `${b.batch_number}${brickLabel}${firedLabel}`,
    };
  });

  const handleAddBricksPreset = (increment: number) => {
    const current = Number(form.getValues("total_bricks") || 0);
    form.setValue("total_bricks", current + increment, {
      shouldValidate: true,
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="rounded-xl border border-border bg-card p-4 sm:p-6 shadow-xs space-y-6">
          {/* Form Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-2.5">
              <Link href="/transport">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 w-8 p-0 text-xs"
                >
                  <ArrowLeft className="h-4 w-4" />
                </Button>
              </Link>
              <div>
                <h1 className="text-lg font-bold text-foreground flex items-center gap-2">
                  <Truck className="h-5 w-5 text-primary" />
                  New Brick Delivery Trip / नवीन वीट पोहोच ट्रिप
                </h1>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Select source Bhatti, transport mode, customer details, brick
                  rate, and advance received.
                </p>
              </div>
            </div>
            <Badge variant="outline" className="w-fit font-mono">
              Trip No: Auto-generated
            </Badge>
          </div>

          {/* 1. Dispatch & Bhatti Details */}
          <div className="space-y-3">
            <h3 className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <Factory className="h-3.5 w-3.5 text-primary" /> 1. Dispatch &amp;
              Bhatti Source / भट्टी व दिनांक
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="delivery_date"
                render={({ field }) => (
                  <FormItem className="space-y-1">
                    <FormLabel>
                      Delivery Date / दिनांक{" "}
                      <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="date"
                        {...field}
                        value={field.value || ""}
                        className="h-9"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="batch_id"
                render={({ field, fieldState }) => (
                  <FormItem className="space-y-1">
                    <FormLabel>
                      Select Bhatti (Production Batch) / भट्टी निवडा{" "}
                      <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Select
                        value={field.value || ""}
                        onValueChange={field.onChange}
                        options={batchOptions}
                        disabled={loadingBatches}
                        error={!!fieldState.error}
                        placeholder={
                          loadingBatches
                            ? "Loading Bhattis..."
                            : batchOptions.length === 0
                              ? "No Bhatti found in Production"
                              : "-- Select Bhatti --"
                        }
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </div>

          {/* 2. Transport Mode & Driver Details */}
          <div className="space-y-3 pt-4 border-t border-border">
            <h3 className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <Tractor className="h-3.5 w-3.5 text-primary" /> 2. Transport Mode
              &amp; Driver / वाहतूक प्रकार
            </h3>

            <FormField
              control={form.control}
              name="transport_mode"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel>
                    Delivered By / वाहतूक प्रकार{" "}
                    <span className="text-destructive">*</span>
                  </FormLabel>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        field.onChange("OWN_TRACTOR");
                        form.setValue("customer_vehicle_number", "");
                      }}
                      className={`flex items-start gap-3 p-3 rounded-lg border text-left transition-all cursor-pointer ${
                        field.value === "OWN_TRACTOR"
                          ? "border-primary bg-primary/10 ring-1 ring-primary"
                          : "border-border bg-card hover:bg-muted/40"
                      }`}
                    >
                      <Tractor
                        className={`h-5 w-5 mt-0.5 shrink-0 ${
                          field.value === "OWN_TRACTOR"
                            ? "text-primary"
                            : "text-muted-foreground"
                        }`}
                      />
                      <div>
                        <p className="text-xs font-bold text-foreground">
                          Our Tractor / स्वतःचा ट्रॅक्टर
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          Bricks delivered using our own tractor &amp; driver.
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        field.onChange("CUSTOMER_VEHICLE");
                        form.setValue("driver_rate", 0);
                      }}
                      className={`flex items-start gap-3 p-3 rounded-lg border text-left transition-all cursor-pointer ${
                        field.value === "CUSTOMER_VEHICLE"
                          ? "border-primary bg-primary/10 ring-1 ring-primary"
                          : "border-border bg-card hover:bg-muted/40"
                      }`}
                    >
                      <Truck
                        className={`h-5 w-5 mt-0.5 shrink-0 ${
                          field.value === "CUSTOMER_VEHICLE"
                            ? "text-primary"
                            : "text-muted-foreground"
                        }`}
                      />
                      <div>
                        <p className="text-xs font-bold text-foreground">
                          Customer Vehicle / ग्राहकाचे वाहन
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          Customer arranged their own tractor, tempo, or truck.
                        </p>
                      </div>
                    </button>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {transportMode === "OWN_TRACTOR" ? (
                <>
                  <FormField
                    control={form.control}
                    name="driver_name"
                    render={({ field }) => (
                      <FormItem className="space-y-1">
                        <FormLabel>Driver Name / ड्रायव्हरचे नाव</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Enter tractor driver name"
                            {...field}
                            value={field.value || ""}
                            className="h-9"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="driver_rate"
                    render={({ field }) => (
                      <FormItem className="space-y-1">
                        <FormLabel>
                          Driver Rate (₹) / ड्रायव्हर भाडे
                        </FormLabel>
                        <FormControl>
                          <FormattedNumberInput
                            allowDecimal
                            value={toNumericInputValue(field.value)}
                            onChange={(val) =>
                              field.onChange(val === "" ? 0 : Number(val))
                            }
                            placeholder="e.g. 500"
                            className="h-9"
                          />
                        </FormControl>
                        <p className="text-[11px] text-muted-foreground">
                          Driver trip wage (internal tracking, not added to
                          customer bill)
                        </p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </>
              ) : (
                <>
                  <FormField
                    control={form.control}
                    name="customer_vehicle_number"
                    render={({ field }) => (
                      <FormItem className="space-y-1">
                        <FormLabel>
                          Customer Vehicle Number / गाडी नंबर
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g. MH-12-XY-4321"
                            {...field}
                            value={field.value || ""}
                            className="h-9 uppercase"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="driver_name"
                    render={({ field }) => (
                      <FormItem className="space-y-1">
                        <FormLabel>Driver Name / ड्रायव्हरचे नाव</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Driver / vehicle contact name"
                            {...field}
                            value={field.value || ""}
                            className="h-9"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </>
              )}
            </div>
          </div>

          {/* 3. Customer & Delivery Site Details */}
          <div className="space-y-3 pt-4 border-t border-border">
            <h3 className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <User className="h-3.5 w-3.5 text-primary" /> 3. Customer &amp;
              Delivery Site / ग्राहक व ठिकाण
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <FormField
                control={form.control}
                name="customer_name"
                render={({ field }) => (
                  <FormItem className="space-y-1">
                    <FormLabel>
                      Customer Name / ग्राहकाचे नाव{" "}
                      <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. Suresh Patil"
                        {...field}
                        value={field.value || ""}
                        className="h-9"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="customer_phone"
                render={({ field }) => (
                  <FormItem className="space-y-1">
                    <FormLabel className="flex items-center gap-1">
                      <Phone className="h-3 w-3 text-muted-foreground" />
                      Phone Number / मोबाईल नंबर
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="tel"
                        inputMode="tel"
                        placeholder="e.g. 9876543210"
                        {...field}
                        value={field.value || ""}
                        className="h-9"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="delivery_address"
                render={({ field }) => (
                  <FormItem className="space-y-1">
                    <FormLabel className="flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-muted-foreground" />
                      Delivery Site / ठिकाण{" "}
                      <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Village / Site / Landmark"
                        {...field}
                        value={field.value || ""}
                        className="h-9"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </div>

          {/* 4. Bricks, Decided Rate & Payment */}
          <div className="space-y-4 pt-4 border-t border-border">
            <h3 className="text-[11px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
              <Coins className="h-3.5 w-3.5" /> 4. Bricks Quantity, Decided Rate
              &amp; Payment / विटा, दर व रक्कम
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Total Delivered Bricks */}
              <FormField
                control={form.control}
                name="total_bricks"
                render={({ field }) => (
                  <FormItem className="space-y-1">
                    <FormLabel>
                      Total Delivered Bricks / एकूण विटा{" "}
                      <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <FormattedNumberInput
                        value={toNumericInputValue(field.value)}
                        onChange={(val) =>
                          field.onChange(val === "" ? "" : Number(val))
                        }
                        placeholder="e.g. 5,000"
                        className="h-9"
                      />
                    </FormControl>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {BRICK_QTY_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => handleAddBricksPreset(preset)}
                          className="px-2 py-0.5 text-[10px] font-semibold rounded border border-border bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        >
                          +{preset.toLocaleString("en-IN")}
                        </button>
                      ))}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Rate per 1,000 Bricks (Manual) */}
              <FormField
                control={form.control}
                name="decided_rate"
                render={({ field }) => (
                  <FormItem className="space-y-1">
                    <FormLabel>
                      Rate per 1,000 Bricks (₹) / प्रति १,००० विटा दर{" "}
                      <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <FormattedNumberInput
                        allowDecimal
                        value={toNumericInputValue(field.value)}
                        onChange={(val) =>
                          field.onChange(val === "" ? "" : Number(val))
                        }
                        placeholder="e.g. 6,500"
                        className="h-9"
                      />
                    </FormControl>
                    <p className="text-[11px] text-muted-foreground">
                      Enter decided rate for 1,000 bricks
                    </p>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Auto-Calculated Cost per 1 Brick (Non-editable) */}
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground block leading-none pb-1">
                  1 Brick Cost (₹) / १ विटेचा दर
                </label>
                <Input
                  type="text"
                  readOnly
                  disabled
                  value={perBrickCost > 0 ? `₹ ${perBrickCost}` : "—"}
                  className="h-9 bg-muted/50 font-mono font-semibold text-foreground opacity-100 cursor-not-allowed"
                />
                <p className="text-[11px] text-muted-foreground">
                  Auto-calculated (Rate ÷ 1,000)
                </p>
              </div>
            </div>

            {/* Advance Payment & Payment Mode */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <FormField
                control={form.control}
                name="advance_amount"
                render={({ field }) => (
                  <FormItem className="space-y-1">
                    <FormLabel>
                      Advance Payment Received (₹) / आगाऊ जमा
                    </FormLabel>
                    <FormControl>
                      <FormattedNumberInput
                        allowDecimal
                        value={toNumericInputValue(field.value)}
                        onChange={(val) =>
                          field.onChange(val === "" ? 0 : Number(val))
                        }
                        placeholder="e.g. 10,000"
                        className="h-9"
                      />
                    </FormControl>
                    <p className="text-[11px] text-muted-foreground">
                      Auto-recorded in Payments when greater than ₹0
                    </p>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="payment_mode"
                render={({ field }) => (
                  <FormItem className="space-y-1">
                    <FormLabel>Payment Mode / पेमेंट पद्धत</FormLabel>
                    <FormControl>
                      <Select
                        value={field.value || "CASH"}
                        onValueChange={field.onChange}
                        options={PAYMENT_MODE_OPTIONS}
                        disabled={advanceAmount <= 0}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="payment_reference"
                render={({ field }) => (
                  <FormItem className="space-y-1">
                    <FormLabel>Receipt / UPI Reference</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Optional ref / txn ID"
                        {...field}
                        value={field.value || ""}
                        disabled={advanceAmount <= 0}
                        className="h-9"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Auto-Calculated Financial Summary */}
            <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Calculator className="h-4 w-4 text-primary" />
                  Auto-Calculated Payment Summary / स्वयंचलित हिशोब
                </span>
                <Badge
                  variant={
                    financials.paymentStatus === "PAID"
                      ? "success"
                      : financials.paymentStatus === "PARTIAL"
                        ? "warning"
                        : "secondary"
                  }
                >
                  {financials.paymentStatus === "PAID"
                    ? "Paid in Full / पूर्ण जमा"
                    : financials.paymentStatus === "PARTIAL"
                      ? "Partial Advance / काही रक्कम जमा"
                      : "Pending / येणे बाकी"}
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-lg bg-card border border-border p-3">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Decided Total Amount / ठरलेली रक्कम
                  </p>
                  <p className="text-lg font-bold text-foreground mt-0.5 font-mono">
                    {formatINR(financials.decidedAmount)}
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    {totalBricks > 0 && decidedRate > 0
                      ? `${totalBricks.toLocaleString("en-IN")} bricks @ ${formatINR(decidedRate)} / 1,000 (₹${perBrickCost}/brick)`
                      : "Enter bricks & rate above"}
                  </p>
                </div>

                <div className="rounded-lg bg-card border border-border p-3">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Received Till Now / आतापर्यंत जमा
                  </p>
                  <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 font-mono">
                    {formatINR(financials.receivedAmount)}
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    Includes advance entered on this trip
                  </p>
                </div>

                <div className="rounded-lg bg-card border border-border p-3">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Balance Receivable / शिल्लक येणे बाकी
                  </p>
                  <p className="text-lg font-bold text-amber-600 dark:text-amber-400 mt-0.5 font-mono">
                    {formatINR(financials.balanceAmount)}
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    Decided Amount − Received Till Now
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 5. Notes & Remarks */}
          <div className="space-y-2 pt-4 border-t border-border">
            <h3 className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5 text-primary" /> 5. Notes &amp;
              Remarks / इतर नोंद
            </h3>
            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem className="space-y-1">
                  <FormControl>
                    <textarea
                      rows={2}
                      placeholder="Optional unloading notes, brick grade/quality remark, or landmark..."
                      {...field}
                      value={field.value || ""}
                      className="w-full rounded-md border border-border bg-card px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-border">
            {onCancel && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onCancel}
                disabled={isSubmitting}
                className="h-9"
              >
                Cancel
              </Button>
            )}
            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting}
              className="gap-2 px-5 h-9"
            >
              {isSubmitting ? (
                "Saving Delivery Trip..."
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Save Brick Delivery Trip
                </>
              )}
            </Button>
          </div>
        </div>
      </form>
    </Form>
  );
}
