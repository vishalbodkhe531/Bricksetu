"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Fuel,
  X,
  Package,
  Flame,
  AlertTriangle,
  ShoppingCart,
  CheckCircle2,
  Circle,
  Calendar,
  User,
  BadgeCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  useCreateBatchConsumption,
  useCatalogueSummary,
  useRecentLots,
} from "../hooks/useProduction";
import { useRawMaterialsList } from "@/features/materials/hooks/useMaterials";
import { DatePicker } from "@/components/ui/date-picker";
import { FormattedNumberInput } from "@/components/ui/formatted-number-input";
import { Select, SelectOption } from "@/components/ui/select";
import { formatDateDdMmYyyy } from "@/lib/utils";

interface RecordConsumptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  batchId: string;
  orgId: string;
}

export function RecordConsumptionModal({
  isOpen,
  onClose,
  batchId,
  orgId,
}: RecordConsumptionModalProps) {
  const createConsumption = useCreateBatchConsumption(batchId, orgId);

  // 1. Fetch material list directly from Materials & Purchases module (/api/materials)
  const { data: materials = [], isLoading: isLoadingMaterials } =
    useRawMaterialsList(orgId);

  // Also fetch catalogue summary for total_consumed stats
  const { data: catalogueSummary = [] } = useCatalogueSummary(orgId, isOpen);

  // Form State
  const [selectedMaterialKey, setSelectedMaterialKey] = useState<string>("");
  const [selectedLotId, setSelectedLotId] = useState<string>("");
  const [materialName, setMaterialName] = useState<string>("");
  const [materialUnit, setMaterialUnit] = useState<string>("Unit");
  const [unitRate, setUnitRate] = useState<string>("");
  const [consumptionDate, setConsumptionDate] = useState<string>("");
  const [quantity, setQuantity] = useState<string>("");
  const [notes, setNotes] = useState<string>("");

  // Determine if custom mode
  const isCustomMode = selectedMaterialKey === "custom";
  const selectedMaterialId =
    !isCustomMode && selectedMaterialKey.startsWith("mat:")
      ? selectedMaterialKey.replace("mat:", "")
      : null;

  // Selected material object (combining Materials & Purchases list item with consumption summary)
  const currentMaterial = useMemo(() => {
    if (!selectedMaterialId) return null;
    const mat = materials.find((m) => m.id === selectedMaterialId);
    if (!mat) return null;
    const summary = catalogueSummary.find((s) => s.id === selectedMaterialId);
    return {
      ...mat,
      total_available: summary ? summary.total_available : mat.available_stock,
      total_consumed: summary
        ? summary.total_consumed
        : Math.max(0, mat.total_quantity_purchased - mat.available_stock),
    };
  }, [materials, catalogueSummary, selectedMaterialId]);

  // 2. Fetch 2 latest purchase ledger records / lots for the selected material
  const { data: recentLots = [], isLoading: isLoadingLots } = useRecentLots(
    selectedMaterialId,
    orgId
  );

  const selectedLot = useMemo(() => {
    if (!selectedLotId) return null;
    return (
      recentLots.find(
        (l) => l.id === selectedLotId || l.lot_id === selectedLotId || l.purchase_id === selectedLotId
      ) || null
    );
  }, [recentLots, selectedLotId]);

  // Set default consumption date
  useEffect(() => {
    if (isOpen && !consumptionDate) {
      setConsumptionDate(new Date().toISOString().split("T")[0]);
    }
  }, [isOpen, consumptionDate]);

  // Reset form helper
  const resetForm = () => {
    setSelectedMaterialKey("");
    setSelectedLotId("");
    setMaterialName("");
    setMaterialUnit("Unit");
    setUnitRate("");
    setQuantity("");
    setNotes("");
  };

  const handleModalClose = () => {
    resetForm();
    onClose();
  };

  // When material selection changes
  const handleMaterialChange = (key: string) => {
    setSelectedMaterialKey(key);
    setSelectedLotId("");

    if (!key) {
      setMaterialName("");
      setMaterialUnit("Unit");
      setUnitRate("");
      return;
    }

    if (key === "custom") {
      setMaterialName("");
      setMaterialUnit("Unit");
      setUnitRate("");
      return;
    }

    if (key.startsWith("mat:")) {
      const matId = key.replace("mat:", "");
      const mat = materials.find((m) => m.id === matId);
      if (mat) {
        setMaterialName(mat.name);
        setMaterialUnit(mat.unit || "Unit");
        setUnitRate("");
      }
    }
  };

  // When a purchase ledger record / lot is selected
  const handleLotSelect = (lotId: string) => {
    setSelectedLotId(lotId);
    if (!lotId) return;

    const lot = recentLots.find(
      (l) => l.id === lotId || l.lot_id === lotId || l.purchase_id === lotId
    );
    if (lot) {
      // Auto-fill unit cost in Rupees
      const costInRupees = lot.unit_cost_paise
        ? (lot.unit_cost_paise / 100).toString()
        : "";
      setUnitRate(costInRupees);
    }
  };

  // Auto-select latest purchase lot that has available stock when recentLots loads
  useEffect(() => {
    if (selectedMaterialId && recentLots.length > 0 && !selectedLotId) {
      const availableLot = recentLots.find((l) => l.available_quantity > 0);
      if (availableLot) {
        const targetId = availableLot.lot_id || availableLot.id;
        setSelectedLotId(targetId);
        const costInRupees = availableLot.unit_cost_paise
          ? (availableLot.unit_cost_paise / 100).toString()
          : "";
        setUnitRate(costInRupees);
      }
    }
  }, [selectedMaterialId, recentLots, selectedLotId]);

  if (!isOpen) return null;

  // Options for main material selector
  const materialOptions: SelectOption[] = [
    ...materials.map((m) => ({
      value: `mat:${m.id}`,
      label: `${m.name} (${m.unit})`,
    })),
    {
      value: "custom",
      label: "+ Add Other / नवीन साहित्य नाव टाका",
    },
  ];

  const rawParsedQty = parseFloat(quantity);
  const parsedQty =
    Number.isFinite(rawParsedQty) && rawParsedQty > 0 ? rawParsedQty : 0;
  const parsedRate = parseFloat(unitRate) || 0;
  const calculatedTotalCost = parsedQty * parsedRate;

  // Stock & edge-case validations (skipped only in custom ad-hoc mode)
  const totalAvailable = currentMaterial?.total_available ?? 0;
  const lotAvailable = selectedLot?.available_quantity ?? 0;

  const isMaterialOutOfStock =
    !isCustomMode && !!currentMaterial && totalAvailable <= 0;
  const isLotOutOfStock =
    !isCustomMode && !!selectedLot && lotAvailable <= 0;
  const isNoAvailableLot =
    !isCustomMode &&
    !!selectedMaterialId &&
    !isLoadingLots &&
    recentLots.length > 0 &&
    recentLots.every((l) => l.available_quantity <= 0);
  const isQuantityExceedingLot =
    !isCustomMode && !!selectedLot && parsedQty > lotAvailable;
  const isQuantityExceedingTotal =
    !isCustomMode && !!currentMaterial && parsedQty > totalAvailable;

  const maxAllowedQty = selectedLot ? lotAvailable : totalAvailable;
  const hasStockError =
    isMaterialOutOfStock ||
    isLotOutOfStock ||
    isNoAvailableLot ||
    isQuantityExceedingLot ||
    isQuantityExceedingTotal;

  const isSubmitDisabled =
    createConsumption.isPending ||
    !materialName.trim() ||
    parsedQty <= 0 ||
    hasStockError ||
    (!isCustomMode && !selectedMaterialId) ||
    (!isCustomMode && recentLots.length > 0 && !selectedLotId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!materialName.trim()) {
      toast.error("Please select or enter a material name / कृपया साहित्य निवडा");
      return;
    }

    if (!parsedQty || parsedQty <= 0) {
      toast.error("Please enter a valid positive quantity / कृपया ० पेक्षा जास्त प्रमाण टाका");
      return;
    }

    if (!isCustomMode) {
      if (isMaterialOutOfStock || isNoAvailableLot) {
        toast.error("No remaining stock for this material. Please add a purchase first. / या साहित्याचा साठा शिल्लक नाही.");
        return;
      }

      if (recentLots.length > 0 && !selectedLotId) {
        toast.error("Please select a purchase lot with available stock / कृपया उपलब्ध साठा असलेला खरेदी लॉट निवडा");
        return;
      }

      if (isLotOutOfStock) {
        toast.error("Selected purchase lot is out of stock / निवडलेल्या खरेदी लॉटचा साठा संपला आहे");
        return;
      }

      if (isQuantityExceedingLot) {
        toast.error(
          `Quantity (${parsedQty}) cannot exceed available lot stock (${lotAvailable} ${materialUnit}) / वापरलेले प्रमाण लॉटमधील उपलब्ध साठ्यापेक्षा (${lotAvailable}) जास्त असू शकत नाही`
        );
        return;
      }

      if (isQuantityExceedingTotal) {
        toast.error(
          `Quantity (${parsedQty}) cannot exceed total remaining stock (${totalAvailable} ${materialUnit}) / वापरलेले प्रमाण एकूण शिल्लक साठ्यापेक्षा (${totalAvailable}) जास्त असू शकत नाही`
        );
        return;
      }
    }

    createConsumption.mutate(
      {
        material_lot_id: selectedLotId || null,
        material_id: selectedMaterialId || null,
        material_name: materialName.trim(),
        material_unit: materialUnit.trim() || "Unit",
        unit_cost_rupees: parsedRate || 0,
        consumption_date: consumptionDate,
        quantity: parsedQty,
        notes: notes.trim() || null,
      },
      {
        onSuccess: () => {
          toast.success("Material usage recorded / इंधन वापर नोंदवला!");
          handleModalClose();
        },
        onError: (err: Error) => {
          toast.error(err.message || "Failed to record material usage");
        },
      }
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-card border border-border rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl animate-in fade-in zoom-in-95 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h3 className="text-base font-bold text-foreground flex items-center gap-2">
            <Fuel className="h-5 w-5 text-amber-500" /> Record Material Usage /
            इंधन वापर नोंदवा
          </h3>
          <button
            onClick={handleModalClose}
            type="button"
            className="text-muted-foreground hover:text-foreground rounded p-1 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Main Material Selector from Materials Module */}
          <div>
            <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
              Select Material or Fuel / इंधन किंवा साहित्य निवडा *
            </label>
            <Select
              value={selectedMaterialKey}
              onValueChange={handleMaterialChange}
              placeholder={
                isLoadingMaterials
                  ? "Loading materials..."
                  : "-- Choose Material from Inventory / साहित्य निवडा --"
              }
              options={materialOptions}
            />
          </div>

          {/* Stock Metrics Card (Total Remaining & Total Used) */}
          {currentMaterial && (
            <div className="grid grid-cols-2 gap-2 p-3 bg-muted/40 rounded-lg border border-border/80">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Package className="h-4 w-4" />
                </div>
                <div>
                  <span className="text-[10px] uppercase font-semibold text-muted-foreground block leading-none">
                    Total Remaining / शिल्लक साठा
                  </span>
                  <span className="text-sm font-bold font-mono text-foreground mt-0.5 block">
                    {currentMaterial.total_available.toLocaleString("en-IN")}{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      {currentMaterial.unit}
                    </span>
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <Flame className="h-4 w-4" />
                </div>
                <div>
                  <span className="text-[10px] uppercase font-semibold text-muted-foreground block leading-none">
                    Total Consumed / एकूण वापर
                  </span>
                  <span className="text-sm font-bold font-mono text-amber-600 dark:text-amber-400 mt-0.5 block">
                    {currentMaterial.total_consumed.toLocaleString("en-IN")}{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      {currentMaterial.unit}
                    </span>
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* 2 Latest Purchase Ledger List */}
          {selectedMaterialId && !isCustomMode && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1.5">
                  <ShoppingCart className="h-3.5 w-3.5 text-blue-500" />
                  Purchase Ledger / खरेदी लेजर (2 Latest Purchases Datewise) *
                </label>
                {recentLots.length > 0 && (
                  <span className="text-[10px] text-muted-foreground font-mono">
                    Showing latest {recentLots.length}
                  </span>
                )}
              </div>

              {isLoadingLots ? (
                <div className="text-xs text-muted-foreground py-2 font-mono">
                  खरेदी इतिहास लोड होत आहे... (Loading purchase ledger...)
                </div>
              ) : recentLots.length > 0 ? (
                <div className="space-y-2">
                  {recentLots.map((item, index) => {
                    const isSelected =
                      selectedLotId === item.id ||
                      selectedLotId === item.lot_id ||
                      selectedLotId === item.purchase_id;
                    const itemTargetId = item.lot_id || item.id;
                    const isExhausted = item.available_quantity <= 0;
                    const rateRupees = item.unit_cost_paise / 100;
                    const totalRupees =
                      (item.total_amount_paise ||
                        item.initial_quantity * item.unit_cost_paise) / 100;

                    return (
                      <div
                        key={item.id}
                        onClick={() => {
                          if (!isExhausted) handleLotSelect(itemTargetId);
                        }}
                        className={`rounded-lg border p-3 transition-all ${
                          isExhausted
                            ? "cursor-not-allowed opacity-60 border-border/50 bg-muted/20"
                            : isSelected
                              ? "cursor-pointer border-primary bg-primary/5 shadow-xs ring-1 ring-primary/40"
                              : "cursor-pointer border-border/80 bg-card hover:bg-muted/40 hover:border-border"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {isSelected ? (
                              <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                            ) : (
                              <Circle className="h-4 w-4 text-muted-foreground shrink-0" />
                            )}
                            <div>
                              <span className="font-semibold text-xs text-foreground font-mono">
                                {item.purchase_number
                                  ? `Purchase #${item.purchase_number}`
                                  : `Lot #${item.lot_number}`}
                              </span>
                              {index === 0 && !isExhausted && (
                                <span className="ml-2 inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[10px] font-medium bg-blue-500/10 text-blue-600 dark:text-blue-400">
                                  <BadgeCheck className="h-3 w-3" />
                                  Latest / सर्वात नवीन
                                </span>
                              )}
                              {isExhausted && (
                                <span className="ml-2 inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[10px] font-medium bg-destructive/10 text-destructive">
                                  Out of Stock / साठा संपला
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="text-right">
                            <span className="text-[10px] font-mono text-muted-foreground flex items-center gap-1 justify-end">
                              <Calendar className="h-3 w-3" />
                              {formatDateDdMmYyyy(item.received_date)}
                            </span>
                          </div>
                        </div>

                        {/* Supplier and Ledger info */}
                        <div className="mt-2 text-xs grid grid-cols-2 gap-2 text-muted-foreground border-t border-border/40 pt-2">
                          <div className="truncate flex items-center gap-1.5">
                            <User className="h-3 w-3 shrink-0 text-muted-foreground/70" />
                            <span className="truncate">
                              {item.supplier_name || "Direct Purchase / थेट खरेदी"}
                            </span>
                          </div>

                          <div className="text-right">
                            <span className="text-muted-foreground text-[11px]">
                              दर (Rate):{" "}
                            </span>
                            <span className="font-mono font-semibold text-foreground">
                              ₹{rateRupees.toLocaleString("en-IN", {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </span>
                          </div>
                        </div>

                        {/* Quantity metrics */}
                        <div className="mt-2 flex items-center justify-between text-xs bg-muted/40 rounded p-1.5">
                          <div>
                            <span className="text-[10px] text-muted-foreground block">
                              Purchased / खरेदी प्रमाण:
                            </span>
                            <span className="font-mono font-medium text-foreground">
                              {item.initial_quantity} {materialUnit}
                            </span>
                          </div>

                          <div className="text-center">
                            <span className="text-[10px] text-muted-foreground block">
                              Total Cost / एकूण मूल्य:
                            </span>
                            <span className="font-mono font-medium text-foreground">
                              ₹{totalRupees.toLocaleString("en-IN", {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </span>
                          </div>

                          <div className="text-right">
                            <span className="text-[10px] text-muted-foreground block">
                              Available / शिल्लक:
                            </span>
                            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                              {item.available_quantity} {materialUnit}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-500" />
                  <div>
                    <span className="font-semibold block">
                      No purchase ledger records found / खरेदी लेजरमध्ये नोंद नाही
                    </span>
                    Usage will be recorded under standard tracking for this material.
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Custom Material Input Fields */}
          {isCustomMode && (
            <div className="grid grid-cols-3 gap-3 p-3 bg-muted/30 rounded-lg border border-border/60">
              <div className="col-span-2">
                <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
                  Material Name / साहित्याचे नाव *
                </label>
                <Input
                  value={materialName}
                  onChange={(e) => setMaterialName(e.target.value)}
                  placeholder="e.g. Rice Husk / डिझेल"
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
                  Unit / एकक
                </label>
                <Input
                  value={materialUnit}
                  onChange={(e) => setMaterialUnit(e.target.value)}
                  placeholder="e.g. Ton, Litres"
                  required
                />
              </div>
            </div>
          )}

          {/* Date & Quantity */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
                Usage Date / वापर तारीख *
              </label>
              <DatePicker
                value={consumptionDate}
                onChange={setConsumptionDate}
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold text-muted-foreground block">
                  Quantity Used ({materialUnit || "Units"}) *
                </label>
                {!isCustomMode && currentMaterial && (
                  <span
                    className={`text-[10px] font-mono ${
                      maxAllowedQty <= 0
                        ? "text-destructive font-semibold"
                        : "text-muted-foreground"
                    }`}
                  >
                    Max: {maxAllowedQty} {materialUnit}
                  </span>
                )}
              </div>
              <FormattedNumberInput
                allowDecimal
                value={quantity}
                onChange={(val) => {
                  // Prevent negative sign in quantity input
                  if (val.startsWith("-")) return;
                  setQuantity(val);
                }}
                placeholder="e.g. 5.5"
                disabled={isMaterialOutOfStock || isNoAvailableLot}
                className={
                  isQuantityExceedingLot || isQuantityExceedingTotal
                    ? "border-destructive focus-visible:ring-destructive"
                    : ""
                }
                required
              />
            </div>
          </div>

          {/* Blocking Stock Error Banner */}
          {hasStockError && (
            <div className="flex items-start gap-2 p-2.5 bg-destructive/10 border border-destructive/30 rounded-md text-[11px] text-destructive font-medium">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                {isMaterialOutOfStock || isNoAvailableLot
                  ? `No remaining stock for ${materialName}. Please add a purchase in Materials & Purchases first. / या साहित्याचा साठा शिल्लक नाही (0 ${materialUnit}). कृपया आधी खरेदी नोंदवा.`
                  : isLotOutOfStock
                    ? "Selected purchase lot is out of stock. Please select another lot. / निवडलेल्या लॉटचा साठा संपला आहे."
                    : `Entered quantity (${parsedQty} ${materialUnit}) exceeds available stock (${maxAllowedQty} ${materialUnit}). Maximum allowed is ${maxAllowedQty} ${materialUnit}. / वापरलेले प्रमाण उपलब्ध साठ्यापेक्षा (${maxAllowedQty} ${materialUnit}) जास्त असू शकत नाही.`}
              </span>
            </div>
          )}

          {/* Total Cost Calculation (and Rate input only for Custom Mode) */}
          {isCustomMode ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
                  Rate / दर (₹ per {materialUnit || "unit"})
                </label>
                <FormattedNumberInput
                  allowDecimal
                  value={unitRate}
                  onChange={setUnitRate}
                  placeholder="e.g. 8500"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
                  Total Cost / एकूण खर्च (₹)
                </label>
                <div className="h-9 px-3 flex items-center rounded-md border border-amber-500/30 bg-amber-500/10 font-mono font-bold text-amber-600 dark:text-amber-400 text-xs">
                  ₹{" "}
                  {calculatedTotalCost.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div>
              <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
                Total Cost / एकूण खर्च (₹)
              </label>
              <div className="h-9 px-3 flex items-center justify-between rounded-md border border-amber-500/30 bg-amber-500/10 font-mono font-bold text-amber-600 dark:text-amber-400 text-xs">
                <span>
                  ₹{" "}
                  {calculatedTotalCost.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
                {parsedRate > 0 && (
                  <span className="text-[11px] font-normal text-amber-700/80 dark:text-amber-300/80">
                    @ ₹{parsedRate.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / {materialUnit || "unit"}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Notes */}
          <div>
            <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
              Notes / टिप्पणी (Optional)
            </label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Firing cycle fuel usage, furnace feeding"
            />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={handleModalClose}
            >
              Cancel / रद्द करा
            </Button>
            <Button type="submit" disabled={isSubmitDisabled}>
              {createConsumption.isPending
                ? "Recording..."
                : "Record Usage / नोंदवा"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
