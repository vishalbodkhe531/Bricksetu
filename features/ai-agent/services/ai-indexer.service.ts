import { prisma } from "@/lib/prisma";
import {
  indexKnowledgeItems,
  type BrickSetuVectorModule,
  type KnowledgeIndexItem,
} from "@/lib/ai/pinecone";
import {
  formatIsoDate,
  formatPaiseInr,
  truncateSnippet,
} from "../utils/ai-formatters";
import type { KnowledgeDomain } from "../types/ai-agent.types";

interface IndexDocumentDraft {
  id: string;
  module: BrickSetuVectorModule;
  namespaceLabel: string;
  title: string;
  recordRef: string;
  href: string;
  text: string;
  updatedAt: string;
}

export interface SyncIndexResult {
  totalRecordsIndexed: number;
  byModule: Record<BrickSetuVectorModule, number>;
  syncedAt: string;
}

const ALL_MODULES: BrickSetuVectorModule[] = [
  "production",
  "workers",
  "inventory",
  "sales",
  "payments",
  "transport",
];

function resolveModulesToSync(domain: KnowledgeDomain): BrickSetuVectorModule[] {
  if (domain === "all") return ALL_MODULES;
  return [domain];
}

async function buildProductionDocuments(
  businessUnitId: string,
): Promise<IndexDocumentDraft[]> {
  const batches = await prisma.batches.findMany({
    where: { business_unit_id: businessUnitId },
    include: {
      brick_types: { select: { name: true, code: true } },
      consumption: {
        select: {
          quantity: true,
          cost_paise: true,
          lots: { select: { catalogue: { select: { name: true } } } },
        },
        take: 5,
      },
    },
    orderBy: { updated_at: "desc" },
    take: 60,
  });

  return batches.map((b) => {
    const materialsSummary =
      b.consumption.length > 0
        ? b.consumption
            .map(
              (c) =>
                `${c.lots.catalogue.name}: ${Number(c.quantity)} (${formatPaiseInr(c.cost_paise)})`,
            )
            .join(", ")
        : "No material consumption logged";

    const text = truncateSnippet(
      `Batch ${b.batch_number} for brick type ${b.brick_types.name} (${b.brick_types.code}). Current stage: ${b.stage}, status: ${b.status}. Target: ${b.target_quantity}, Moulded: ${b.moulded_quantity}, Dried: ${b.dried_quantity}, Fired Good: ${b.fired_good_quantity}, Damaged: ${b.damaged_quantity}. Start date: ${formatIsoDate(b.start_date)}${b.end_date ? `, End date: ${formatIsoDate(b.end_date)}` : ""}. Materials: ${materialsSummary}.${b.notes ? ` Notes: ${b.notes}` : ""}`,
      600,
    );

    return {
      id: `production:batch:${b.id}`,
      module: "production",
      namespaceLabel: "kiln-batches",
      title: `Batch ${b.batch_number} (${b.brick_types.name})`,
      recordRef: `Production • ${b.stage} (${b.status})`,
      href: `/production/${b.id}`,
      text,
      updatedAt: b.updated_at.toISOString(),
    };
  });
}

async function buildWorkerDocuments(
  businessUnitId: string,
): Promise<IndexDocumentDraft[]> {
  const workers = await prisma.profiles.findMany({
    where: { business_unit_id: businessUnitId },
    include: {
      daily_work_logs: {
        where: { deleted_at: null },
        select: {
          category: true,
          billable_quantity: true,
          earned_amount_paise: true,
          work_date: true,
        },
        orderBy: { work_date: "desc" },
        take: 15,
      },
      weekly_payments: {
        where: { deleted_at: null },
        select: { amount_paise: true, payment_date: true },
        orderBy: { payment_date: "desc" },
        take: 10,
      },
    },
    orderBy: { updated_at: "desc" },
    take: 80,
  });

  return workers.map((w) => {
    const recentEarnedPaise = w.daily_work_logs.reduce(
      (acc, l) => acc + l.earned_amount_paise,
      0n,
    );
    const recentPaidPaise = w.weekly_payments.reduce(
      (acc, p) => acc + p.amount_paise,
      0n,
    );
    const categories = Array.from(
      new Set(w.daily_work_logs.map((l) => l.category)),
    ).join(", ");

    // Deliberately exclude id_proof_number & emergency phone from vector index
    const text = truncateSnippet(
      `Worker ${w.full_name} (Code: ${w.code}). Status: ${w.is_active ? "Active" : "Inactive"}, Payment Type: ${w.payment_type}, Joined: ${formatIsoDate(w.joining_date)}. Decided Peshgi/Advance: ${formatPaiseInr(w.total_decided_advance_amount)}. Recent work categories: ${categories || "None"}. Recent logged earnings sample: ${formatPaiseInr(recentEarnedPaise)}, recent weekly payouts sample: ${formatPaiseInr(recentPaidPaise)}.`,
      600,
    );

    return {
      id: `workers:profile:${w.id}`,
      module: "workers",
      namespaceLabel: "worker-ledger",
      title: `${w.full_name} (${w.code})`,
      recordRef: `Workers • ${w.is_active ? "Active" : "Inactive"}`,
      href: `/workers/${w.id}`,
      text,
      updatedAt: w.updated_at.toISOString(),
    };
  });
}

async function buildInventoryDocuments(
  businessUnitId: string,
): Promise<IndexDocumentDraft[]> {
  const [finishedLots, materials] = await Promise.all([
    prisma.finished_lots.findMany({
      where: { business_unit_id: businessUnitId },
      include: {
        brick_types: { select: { name: true } },
        brick_grades: { select: { name: true } },
        batches: { select: { batch_number: true } },
      },
      orderBy: { created_at: "desc" },
      take: 60,
    }),
    prisma.catalogue.findMany({
      where: { business_unit_id: businessUnitId },
      include: {
        material_units: { select: { name: true, code: true } },
        lots: {
          select: { available_quantity: true, unit_cost_paise: true },
        },
      },
      take: 60,
    }),
  ]);

  const lotDocs: IndexDocumentDraft[] = finishedLots.map((lot) => ({
    id: `inventory:finished:${lot.id}`,
    module: "inventory",
    namespaceLabel: "stock-materials",
    title: `Finished Stock ${lot.lot_number} (${lot.brick_types.name} - ${lot.brick_grades.name})`,
    recordRef: `Inventory • ${lot.available_quantity.toLocaleString("en-IN")} available`,
    href: "/inventory",
    text: truncateSnippet(
      `Finished Brick Lot ${lot.lot_number}: Type ${lot.brick_types.name}, Grade ${lot.brick_grades.name}${lot.batches ? `, from Batch ${lot.batches.batch_number}` : ""}. Initial Qty: ${lot.initial_quantity}, Available Stock: ${lot.available_quantity}, Unit Cost: ${formatPaiseInr(lot.unit_cost_paise)}.`,
      550,
    ),
    updatedAt: lot.created_at.toISOString(),
  }));

  const materialDocs: IndexDocumentDraft[] = materials.map((mat) => {
    const totalAvailable = mat.lots.reduce(
      (sum, l) => sum + Number(l.available_quantity),
      0,
    );
    const reorder = Number(mat.reorder_level);
    const lowStockNote =
      reorder > 0 && totalAvailable <= reorder
        ? "ALERT: Stock is at or below reorder level."
        : "Stock level healthy.";

    return {
      id: `inventory:material:${mat.id}`,
      module: "inventory",
      namespaceLabel: "stock-materials",
      title: `Raw Material: ${mat.name} (${mat.code})`,
      recordRef: `Materials • ${totalAvailable} ${mat.material_units.code}`,
      href: `/materials/${mat.id}`,
      text: truncateSnippet(
        `Raw Material ${mat.name} (Code: ${mat.code}). Unit: ${mat.material_units.name} (${mat.material_units.code}). Current Available Quantity: ${totalAvailable}. Reorder Level: ${reorder}. ${lowStockNote} ${mat.description ? `Details: ${mat.description}` : ""}`,
        550,
      ),
      updatedAt: mat.created_at.toISOString(),
    };
  });

  return [...lotDocs, ...materialDocs];
}

async function buildSalesDocuments(
  businessUnitId: string,
): Promise<IndexDocumentDraft[]> {
  const [salesRecords, customers] = await Promise.all([
    prisma.records.findMany({
      where: { business_unit_id: businessUnitId },
      include: {
        customers: { select: { name: true, code: true } },
        brick_types: { select: { name: true } },
        brick_grades: { select: { name: true } },
      },
      orderBy: { sale_date: "desc" },
      take: 70,
    }),
    prisma.customers.findMany({
      where: { business_unit_id: businessUnitId },
      orderBy: { updated_at: "desc" },
      take: 60,
    }),
  ]);

  const saleDocs: IndexDocumentDraft[] = salesRecords.map((s) => ({
    id: `sales:record:${s.id}`,
    module: "sales",
    namespaceLabel: "sales-orders",
    title: `Sale ${s.sale_number} • ${s.customers.name}`,
    recordRef: `Sales • ${formatPaiseInr(s.total_amount_paise)}`,
    href: "/sales",
    text: truncateSnippet(
      `Sales Order ${s.sale_number} on ${formatIsoDate(s.sale_date)} for Customer ${s.customers.name} (${s.customers.code}). Item: ${s.quantity} bricks of ${s.brick_types.name} (${s.brick_grades.name}) at ${formatPaiseInr(s.unit_price_paise)}/unit. Total Amount: ${formatPaiseInr(s.total_amount_paise)}.${s.notes ? ` Notes: ${s.notes}` : ""}`,
      550,
    ),
    updatedAt: s.created_at.toISOString(),
  }));

  const customerDocs: IndexDocumentDraft[] = customers.map((c) => ({
    id: `sales:customer:${c.id}`,
    module: "sales",
    namespaceLabel: "sales-orders",
    title: `Customer: ${c.name} (${c.code})`,
    recordRef: `Customers • ${c.is_active ? "Active" : "Inactive"}`,
    href: "/sales",
    text: truncateSnippet(
      `Customer ${c.name} (Code: ${c.code}). Status: ${c.is_active ? "Active" : "Inactive"}.${c.phone ? ` Phone: ${c.phone}.` : ""}${c.address ? ` Address: ${c.address}.` : ""}`,
      500,
    ),
    updatedAt: c.updated_at.toISOString(),
  }));

  return [...saleDocs, ...customerDocs];
}

async function buildPaymentDocuments(
  businessUnitId: string,
): Promise<IndexDocumentDraft[]> {
  const [payments, charges, expenses] = await Promise.all([
    prisma.payments.findMany({
      where: { business_unit_id: businessUnitId },
      include: { payment_methods: { select: { name: true } } },
      orderBy: { payment_date: "desc" },
      take: 60,
    }),
    prisma.charges.findMany({
      where: {
        business_unit_id: businessUnitId,
        status: { not: "PAID" },
      },
      orderBy: { charge_date: "desc" },
      take: 50,
    }),
    prisma.expenses.findMany({
      where: { business_unit_id: businessUnitId },
      include: {
        expense_categories: { select: { name: true } },
        payment_methods: { select: { name: true } },
      },
      orderBy: { expense_date: "desc" },
      take: 50,
    }),
  ]);

  const paymentDocs: IndexDocumentDraft[] = payments.map((p) => ({
    id: `payments:payment:${p.id}`,
    module: "payments",
    namespaceLabel: "payment-ledger",
    title: `Payment ${p.payment_number} (${p.direction})`,
    recordRef: `Payments • ${formatPaiseInr(p.amount_paise)}`,
    href: "/payments",
    text: truncateSnippet(
      `Payment ${p.payment_number} on ${formatIsoDate(p.payment_date)}. Direction: ${p.direction}, Party Type: ${p.party_type}. Amount: ${formatPaiseInr(p.amount_paise)}, Allocated: ${formatPaiseInr(p.allocated_amount_paise)}. Method: ${p.payment_methods.name}.${p.notes ? ` Notes: ${p.notes}` : ""}`,
      550,
    ),
    updatedAt: p.created_at.toISOString(),
  }));

  const chargeDocs: IndexDocumentDraft[] = charges.map((c) => {
    const duePaise = c.amount_paise - c.allocated_amount_paise;
    return {
      id: `payments:charge:${c.id}`,
      module: "payments",
      namespaceLabel: "payment-ledger",
      title: `Open Charge (${c.party_type} • ${c.charge_type})`,
      recordRef: `Dues • ${formatPaiseInr(duePaise)} pending`,
      href: "/payments",
      text: truncateSnippet(
        `Open Charge dated ${formatIsoDate(c.charge_date)} for ${c.party_type} (${c.charge_type}). Status: ${c.status}. Total: ${formatPaiseInr(c.amount_paise)}, Paid/Allocated: ${formatPaiseInr(c.allocated_amount_paise)}, Remaining Due: ${formatPaiseInr(duePaise)}.${c.description ? ` Description: ${c.description}` : ""}`,
        550,
      ),
      updatedAt: c.created_at.toISOString(),
    };
  });

  const expenseDocs: IndexDocumentDraft[] = expenses.map((e) => ({
    id: `payments:expense:${e.id}`,
    module: "payments",
    namespaceLabel: "payment-ledger",
    title: `Expense: ${e.expense_categories.name}`,
    recordRef: `Expenses • ${formatPaiseInr(e.amount_paise)}`,
    href: "/payments",
    text: truncateSnippet(
      `Expense on ${formatIsoDate(e.expense_date)} under ${e.expense_categories.name}. Amount: ${formatPaiseInr(e.amount_paise)} via ${e.payment_methods.name}.${e.payee_name ? ` Payee: ${e.payee_name}.` : ""}${e.notes ? ` Notes: ${e.notes}` : ""}`,
      500,
    ),
    updatedAt: e.created_at.toISOString(),
  }));

  return [...paymentDocs, ...chargeDocs, ...expenseDocs];
}

async function buildTransportDocuments(
  businessUnitId: string,
): Promise<IndexDocumentDraft[]> {
  const [trips, vehicles] = await Promise.all([
    prisma.trips.findMany({
      where: { business_unit_id: businessUnitId },
      include: {
        vehicles: { select: { registration_number: true, driver_name: true } },
        batches: { select: { batch_number: true } },
      },
      orderBy: { trip_date: "desc" },
      take: 60,
    }),
    prisma.vehicles.findMany({
      where: { business_unit_id: businessUnitId },
      take: 40,
    }),
  ]);

  const tripDocs: IndexDocumentDraft[] = trips.map((t) => ({
    id: `transport:trip:${t.id}`,
    module: "transport",
    namespaceLabel: "fleet-trips",
    title: `Trip ${t.vehicles.registration_number} (${formatIsoDate(t.trip_date)})`,
    recordRef: `Transport • ${formatPaiseInr(t.cost_paise)}`,
    href: "/transport",
    text: truncateSnippet(
      `Transport Trip on ${formatIsoDate(t.trip_date)} by vehicle ${t.vehicles.registration_number}${t.vehicles.driver_name ? ` (Driver: ${t.vehicles.driver_name})` : ""}. Route: ${t.origin || "Kiln"} to ${t.destination || "Site"}${t.distance_km ? ` (${Number(t.distance_km)} km)` : ""}. Cost: ${formatPaiseInr(t.cost_paise)}.${t.batches ? ` Batch: ${t.batches.batch_number}.` : ""}${t.notes ? ` Notes: ${t.notes}` : ""}`,
      550,
    ),
    updatedAt: t.created_at.toISOString(),
  }));

  const vehicleDocs: IndexDocumentDraft[] = vehicles.map((v) => ({
    id: `transport:vehicle:${v.id}`,
    module: "transport",
    namespaceLabel: "fleet-trips",
    title: `Vehicle ${v.registration_number}`,
    recordRef: `Fleet • ${v.is_active ? "Active" : "Inactive"}`,
    href: "/transport",
    text: truncateSnippet(
      `Vehicle ${v.registration_number}, Driver: ${v.driver_name || "Unassigned"}, Status: ${v.is_active ? "Active" : "Inactive"}.${v.capacity_details ? ` Capacity: ${v.capacity_details}` : ""}`,
      450,
    ),
    updatedAt: v.created_at.toISOString(),
  }));

  return [...tripDocs, ...vehicleDocs];
}

const MODULE_DOCUMENT_BUILDERS: Record<
  BrickSetuVectorModule,
  (buId: string) => Promise<IndexDocumentDraft[]>
> = {
  production: buildProductionDocuments,
  workers: buildWorkerDocuments,
  inventory: buildInventoryDocuments,
  sales: buildSalesDocuments,
  payments: buildPaymentDocuments,
  transport: buildTransportDocuments,
};

async function recordSyncLog(params: {
  businessUnitId: string;
  module: string;
  recordsIndexed: number;
  status: "SUCCESS" | "FAILED";
  errorMessage?: string;
  triggeredBy?: string;
}) {
  try {
    await prisma.ai_sync_logs.create({
      data: {
        business_unit_id: params.businessUnitId,
        module: params.module,
        records_indexed: params.recordsIndexed,
        status: params.status,
        error_message: params.errorMessage ?? null,
        triggered_by: params.triggeredBy ?? null,
      },
    });
  } catch {
    // Do not break sync response if migration has not created ai_sync_logs yet
  }
}

export async function syncKnowledgeIndexForBusinessUnit(params: {
  businessUnitId: string;
  domain?: KnowledgeDomain;
  triggeredBy?: string;
}): Promise<SyncIndexResult> {
  const domain = params.domain ?? "all";
  const modules = resolveModulesToSync(domain);

  const byModule: Record<BrickSetuVectorModule, number> = {
    production: 0,
    workers: 0,
    inventory: 0,
    sales: 0,
    payments: 0,
    transport: 0,
  };

  try {
    const draftGroups = await Promise.all(
      modules.map((mod) => MODULE_DOCUMENT_BUILDERS[mod](params.businessUnitId)),
    );

    const allDrafts = draftGroups.flat();
    for (const draft of allDrafts) {
      byModule[draft.module] += 1;
    }

    if (allDrafts.length > 0) {
      const items: KnowledgeIndexItem[] = allDrafts.map((draft) => ({
        id: draft.id,
        metadata: {
          business_unit_id: params.businessUnitId,
          module: draft.module,
          namespace_label: draft.namespaceLabel,
          title: draft.title,
          record_ref: draft.recordRef,
          href: draft.href,
          snippet: draft.text,
          updated_at: draft.updatedAt,
        },
      }));

      await indexKnowledgeItems(params.businessUnitId, items);
    }

    await recordSyncLog({
      businessUnitId: params.businessUnitId,
      module: domain,
      recordsIndexed: allDrafts.length,
      status: "SUCCESS",
      triggeredBy: params.triggeredBy,
    });

    return {
      totalRecordsIndexed: allDrafts.length,
      byModule,
      syncedAt: new Date().toISOString(),
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error ?? "Unknown error");
    await recordSyncLog({
      businessUnitId: params.businessUnitId,
      module: domain,
      recordsIndexed: 0,
      status: "FAILED",
      errorMessage: msg.slice(0, 500),
      triggeredBy: params.triggeredBy,
    });
    throw error;
  }
}

export async function getLatestSyncLog(businessUnitId: string) {
  try {
    return await prisma.ai_sync_logs.findFirst({
      where: { business_unit_id: businessUnitId, status: "SUCCESS" },
      orderBy: { synced_at: "desc" },
      select: {
        module: true,
        records_indexed: true,
        synced_at: true,
        status: true,
      },
    });
  } catch {
    return null;
  }
}

