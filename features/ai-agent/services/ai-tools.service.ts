import { prisma } from "@/lib/prisma";
import type { BrickSetuVectorModule } from "@/lib/ai/pinecone";
import { formatIsoDate, formatPaiseInr } from "../utils/ai-formatters";
import type { CitationSource, KnowledgeDomain } from "../types/ai-agent.types";

export interface LiveKilnContextResult {
  summaryText: string;
  relevantModules: BrickSetuVectorModule[];
  fallbackCitations: CitationSource[];
}

function detectRelevantModules(
  query: string,
  domain: KnowledgeDomain,
): BrickSetuVectorModule[] {
  if (domain !== "all") {
    return [domain];
  }

  const q = query.toLowerCase();
  const detected = new Set<BrickSetuVectorModule>();

  if (
    /batch|kiln|bhatti|भट्टी|mould|pathai|firing|dried|brick|yield|stage|production/.test(
      q,
    )
  ) {
    detected.add("production");
  }
  if (
    /worker|labour|labor|wage|peshgi|advance|settlement|salary|pay|earning/.test(
      q,
    )
  ) {
    detected.add("workers");
  }
  if (
    /coal|clay|sand|material|inventory|stock|supplier|lot|reserve|reorder|grade/.test(
      q,
    )
  ) {
    detected.add("inventory");
  }
  if (
    /payment|due|overdue|upi|cash|receipt|ledger|balance|paid|expense|charge|unpaid/.test(
      q,
    )
  ) {
    detected.add("payments");
  }
  if (/sale|order|customer|buyer|party|invoice|revenue|sold/.test(q)) {
    detected.add("sales");
  }
  if (
    /transport|trip|truck|tractor|vehicle|dispatch|delivery|driver|freight/.test(
      q,
    )
  ) {
    detected.add("transport");
  }

  // Broad overview queries touch core operational pillars
  if (detected.size === 0) {
    return ["production", "workers", "inventory", "sales", "payments"];
  }

  return Array.from(detected);
}

async function fetchProductionSnapshot(buId: string): Promise<string> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [batches, todayMoulding, recentBatches] = await Promise.all([
    prisma.batches.groupBy({
      by: ["status"],
      where: { business_unit_id: buId },
      _count: { _all: true },
      _sum: {
        moulded_quantity: true,
        fired_good_quantity: true,
        damaged_quantity: true,
      },
    }),
    prisma.daily_moulding_logs.aggregate({
      where: {
        work_date: { gte: today },
        batches: { business_unit_id: buId },
      },
      _sum: { bricks_moulded: true },
    }),
    prisma.batches.findMany({
      where: { business_unit_id: buId },
      include: { brick_types: { select: { name: true } } },
      orderBy: { start_date: "desc" },
      take: 6,
    }),
  ]);

  const statusLines = batches
    .map(
      (g) =>
        `${g.status}: ${g._count._all} batches (Moulded ${g._sum.moulded_quantity ?? 0}, Fired Good ${g._sum.fired_good_quantity ?? 0}, Damaged ${g._sum.damaged_quantity ?? 0})`,
    )
    .join(" | ");

  const batchLines = recentBatches
    .map(
      (b) =>
        `- ${b.batch_number} (${b.brick_types.name}): Stage=${b.stage}, Status=${b.status}, Moulded=${b.moulded_quantity}, Fired=${b.fired_good_quantity}, Start=${formatIsoDate(b.start_date)}`,
    )
    .join("\n");

  return [
    `[PRODUCTION] Today's Moulding Logs: ${todayMoulding._sum.bricks_moulded ?? 0} bricks.`,
    `Batch Status Summary: ${statusLines || "No batches recorded yet."}`,
    recentBatches.length > 0 ? `Recent Batches:\n${batchLines}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

async function fetchWorkersSnapshot(buId: string): Promise<string> {
  const [activeCount, workers, earningsByWorker, weeklyPaidByWorker] =
    await Promise.all([
      prisma.profiles.count({
        where: { business_unit_id: buId, is_active: true },
      }),
      prisma.profiles.findMany({
        where: { business_unit_id: buId, is_active: true },
        select: {
          id: true,
          full_name: true,
          code: true,
          payment_type: true,
          total_decided_advance_amount: true,
        },
        orderBy: { total_decided_advance_amount: "desc" },
        take: 12,
      }),
      prisma.daily_work_logs.groupBy({
        by: ["worker_id"],
        where: { business_unit_id: buId, deleted_at: null },
        _sum: { earned_amount_paise: true },
      }),
      prisma.weekly_payments.groupBy({
        by: ["worker_id"],
        where: { business_unit_id: buId, deleted_at: null },
        _sum: { amount_paise: true },
      }),
    ]);

  const earnedMap = new Map(
    earningsByWorker.map((e) => [
      e.worker_id,
      e._sum.earned_amount_paise ?? 0n,
    ]),
  );
  const paidMap = new Map(
    weeklyPaidByWorker.map((p) => [p.worker_id, p._sum.amount_paise ?? 0n]),
  );

  const workerLines = workers
    .map((w) => {
      const earned = earnedMap.get(w.id) ?? 0n;
      const weeklyPaid = paidMap.get(w.id) ?? 0n;
      const advance = w.total_decided_advance_amount ?? 0n;
      const net = earned - weeklyPaid - advance;
      return `- ${w.full_name} (${w.code}): Decided Advance=${formatPaiseInr(advance)}, Work Earned=${formatPaiseInr(earned)}, Weekly Paid=${formatPaiseInr(weeklyPaid)}, Net Balance=${formatPaiseInr(net)}`;
    })
    .join("\n");

  return [
    `[WORKERS & WAGES] Active Workers: ${activeCount}.`,
    workers.length > 0
      ? `Top Active Workers (sorted by decided advance):\n${workerLines}`
      : "No active workers found.",
  ].join("\n");
}

async function fetchInventorySnapshot(buId: string): Promise<string> {
  const [finishedStock, rawMaterials] = await Promise.all([
    prisma.finished_lots.findMany({
      where: { business_unit_id: buId, available_quantity: { gt: 0 } },
      include: {
        brick_types: { select: { name: true } },
        brick_grades: { select: { name: true } },
      },
      take: 25,
    }),
    prisma.catalogue.findMany({
      where: { business_unit_id: buId, is_active: true },
      include: {
        material_units: { select: { code: true } },
        lots: { select: { available_quantity: true } },
      },
      take: 25,
    }),
  ]);

  const stockGrouped = new Map<string, number>();
  for (const lot of finishedStock) {
    const key = `${lot.brick_types.name} (${lot.brick_grades.name})`;
    stockGrouped.set(key, (stockGrouped.get(key) ?? 0) + lot.available_quantity);
  }

  const finishedLines = Array.from(stockGrouped.entries())
    .map(([label, qty]) => `- ${label}: ${qty.toLocaleString("en-IN")} bricks`)
    .join("\n");

  const materialLines = rawMaterials
    .map((m) => {
      const qty = m.lots.reduce(
        (acc, l) => acc + Number(l.available_quantity),
        0,
      );
      const reorder = Number(m.reorder_level);
      const alert = reorder > 0 && qty <= reorder ? " [LOW STOCK ALERT]" : "";
      return `- ${m.name} (${m.code}): ${qty} ${m.material_units.code} (Reorder level: ${reorder})${alert}`;
    })
    .join("\n");

  return [
    `[INVENTORY & MATERIALS]`,
    finishedLines
      ? `Finished Brick Stock:\n${finishedLines}`
      : "No finished brick stock available.",
    materialLines
      ? `Raw Materials:\n${materialLines}`
      : "No raw materials registered.",
  ].join("\n");
}

async function fetchSalesSnapshot(buId: string): Promise<string> {
  const [salesAgg, recentSales] = await Promise.all([
    prisma.records.aggregate({
      where: { business_unit_id: buId },
      _count: { _all: true },
      _sum: { quantity: true, total_amount_paise: true },
    }),
    prisma.records.findMany({
      where: { business_unit_id: buId },
      include: {
        customers: { select: { name: true } },
        brick_types: { select: { name: true } },
        brick_grades: { select: { name: true } },
      },
      orderBy: { sale_date: "desc" },
      take: 8,
    }),
  ]);

  const saleLines = recentSales
    .map(
      (s) =>
        `- ${s.sale_number} (${formatIsoDate(s.sale_date)}): ${s.customers.name} — ${s.quantity} ${s.brick_types.name} (${s.brick_grades.name}) = ${formatPaiseInr(s.total_amount_paise)}`,
    )
    .join("\n");

  return [
    `[SALES] Total Orders: ${salesAgg._count._all}, Total Bricks Sold: ${(salesAgg._sum.quantity ?? 0).toLocaleString("en-IN")}, Total Sales Value: ${formatPaiseInr(salesAgg._sum.total_amount_paise)}.`,
    saleLines ? `Recent Sales Orders:\n${saleLines}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

async function fetchPaymentsSnapshot(buId: string): Promise<string> {
  const [incomingAgg, outgoingAgg, unpaidCharges, recentExpenses] =
    await Promise.all([
      prisma.payments.aggregate({
        where: { business_unit_id: buId, direction: "IN" },
        _sum: { amount_paise: true },
        _count: { _all: true },
      }),
      prisma.payments.aggregate({
        where: { business_unit_id: buId, direction: "OUT" },
        _sum: { amount_paise: true },
        _count: { _all: true },
      }),
      prisma.charges.findMany({
        where: { business_unit_id: buId, status: { not: "PAID" } },
        orderBy: { charge_date: "desc" },
        take: 10,
      }),
      prisma.expenses.aggregate({
        where: { business_unit_id: buId },
        _sum: { amount_paise: true },
      }),
    ]);

  let pendingReceivablePaise = 0n;
  let pendingPayablePaise = 0n;
  for (const c of unpaidCharges) {
    const due = c.amount_paise - c.allocated_amount_paise;
    if (due <= 0n) continue;
    if (c.party_type === "CUSTOMER") {
      pendingReceivablePaise += due;
    } else {
      pendingPayablePaise += due;
    }
  }

  const unpaidLines = unpaidCharges
    .slice(0, 6)
    .map(
      (c) =>
        `- ${c.party_type} (${c.charge_type}) on ${formatIsoDate(c.charge_date)}: Total=${formatPaiseInr(c.amount_paise)}, Remaining=${formatPaiseInr(c.amount_paise - c.allocated_amount_paise)}, Status=${c.status}`,
    )
    .join("\n");

  return [
    `[PAYMENTS & DUES] Incoming Receipts (${incomingAgg._count._all}): ${formatPaiseInr(incomingAgg._sum.amount_paise)}. Outgoing Payments (${outgoingAgg._count._all}): ${formatPaiseInr(outgoingAgg._sum.amount_paise)}. Total Logged Expenses: ${formatPaiseInr(recentExpenses._sum.amount_paise)}.`,
    `Open Sample Receivables (Customer): ${formatPaiseInr(pendingReceivablePaise)}, Open Sample Payables: ${formatPaiseInr(pendingPayablePaise)}.`,
    unpaidLines ? `Recent Unpaid Charges:\n${unpaidLines}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

async function fetchTransportSnapshot(buId: string): Promise<string> {
  const [tripAgg, activeVehicles, recentTrips] = await Promise.all([
    prisma.trips.aggregate({
      where: { business_unit_id: buId },
      _count: { _all: true },
      _sum: { cost_paise: true },
    }),
    prisma.vehicles.count({
      where: { business_unit_id: buId, is_active: true },
    }),
    prisma.trips.findMany({
      where: { business_unit_id: buId },
      include: {
        vehicles: { select: { registration_number: true, driver_name: true } },
      },
      orderBy: { trip_date: "desc" },
      take: 6,
    }),
  ]);

  const tripLines = recentTrips
    .map(
      (t) =>
        `- ${formatIsoDate(t.trip_date)}: ${t.vehicles.registration_number} (${t.origin || "Kiln"} → ${t.destination || "Site"}), Freight=${formatPaiseInr(t.cost_paise)}`,
    )
    .join("\n");

  return [
    `[TRANSPORT] Active Vehicles: ${activeVehicles}, Total Trips: ${tripAgg._count._all}, Total Freight Cost: ${formatPaiseInr(tripAgg._sum.cost_paise)}.`,
    tripLines ? `Recent Trips:\n${tripLines}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

const MODULE_SNAPSHOT_FETCHERS: Record<
  BrickSetuVectorModule,
  (buId: string) => Promise<string>
> = {
  production: fetchProductionSnapshot,
  workers: fetchWorkersSnapshot,
  inventory: fetchInventorySnapshot,
  sales: fetchSalesSnapshot,
  payments: fetchPaymentsSnapshot,
  transport: fetchTransportSnapshot,
};

const MODULE_ROUTE_META: Record<
  BrickSetuVectorModule,
  { title: string; href: string; namespace: string }
> = {
  production: {
    title: "Live Production & Batches Register",
    href: "/production",
    namespace: "kiln-batches",
  },
  workers: {
    title: "Live Workers & Peshgi Ledger",
    href: "/workers",
    namespace: "worker-ledger",
  },
  inventory: {
    title: "Live Inventory & Material Stock",
    href: "/inventory",
    namespace: "stock-materials",
  },
  sales: {
    title: "Live Sales & Customer Orders",
    href: "/sales",
    namespace: "sales-orders",
  },
  payments: {
    title: "Live Payments & Charge Dues",
    href: "/payments",
    namespace: "payment-ledger",
  },
  transport: {
    title: "Live Transport & Trip Logs",
    href: "/transport",
    namespace: "fleet-trips",
  },
};

export async function collectLiveKilnContext(
  businessUnitId: string,
  query: string,
  domain: KnowledgeDomain,
): Promise<LiveKilnContextResult> {
  const relevantModules = detectRelevantModules(query, domain);

  const sections = await Promise.all(
    relevantModules.map((mod) => MODULE_SNAPSHOT_FETCHERS[mod](businessUnitId)),
  );

  const fallbackCitations: CitationSource[] = relevantModules
    .slice(0, 3)
    .map((mod) => ({
      id: `live-${mod}`,
      title: MODULE_ROUTE_META[mod].title,
      module: mod,
      namespace: MODULE_ROUTE_META[mod].namespace,
      recordRef: "PostgreSQL • Live Query",
      snippet: `Real-time operational snapshot queried directly from BrickSetu ${mod} records.`,
      score: 1,
      href: MODULE_ROUTE_META[mod].href,
    }));

  return {
    summaryText: sections.join("\n\n"),
    relevantModules,
    fallbackCitations,
  };
}

