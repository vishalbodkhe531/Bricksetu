import type {
  KnowledgeDomain,
  RagQueryRequest,
  RagQueryResponse,
} from "../types/ai-agent.types";

/**
 * Frontend-only preview engine simulating grounded RAG + Pinecone responses.
 * Replace or bypass in `ai-agent.api.ts` once `/api/ai-agent/chat` is implemented.
 */
export function generatePreviewRagResponse(
  request: RagQueryRequest,
): RagQueryResponse {
  const q = request.query.toLowerCase();
  const inferredDomain = inferDomainFromQuery(q, request.domain);

  switch (inferredDomain) {
    case "production":
      return {
        content:
          "### Active Kiln Production Snapshot (Preview)\n\nBased on indexed production logs, kiln operations are progressing across **moulding, loading, and active firing rounds**:\n\n- **Active Firing Cycle**: Current round is tracking normally with steady coal feed and minimal breakage.\n- **Moulding Output**: Pathai (moulding) teams logged consistent green-brick output across Grade A and Grade B moulds.\n- **Stage Bottleneck Check**: Ensure sun-dried bricks are cleared for chamber loading before the next firing shift.\n\n*Note: Live batch numbers, brick counts, and timestamps will stream directly from your PostgreSQL + Pinecone RAG pipeline once backend endpoints are connected.*",
        metrics: [
          { label: "Kiln Scope", value: "Production (भट्टी)", tone: "info" },
          { label: "Stage Focus", value: "Moulding → Firing", tone: "success" },
          { label: "Index Namespace", value: "kiln-batches", tone: "default" },
        ],
        citations: [
          {
            id: "cit-prod-1",
            title: "Production Batch Register & Stage Logs",
            module: "production",
            namespace: "kiln-batches",
            recordRef: "Batches • Stage Transitions",
            snippet:
              "Tracks batch lifecycle from green brick moulding through firing, cooling, and unloading.",
            score: 0.95,
            href: "/production",
          },
          {
            id: "cit-prod-2",
            title: "Raw Material & Coal Consumption Log",
            module: "inventory",
            namespace: "stock-materials",
            recordRef: "Consumption • Firing Fuel",
            snippet:
              "Links coal and raw material lots consumed per active kiln batch.",
            score: 0.88,
            href: "/materials",
          },
        ],
        followUps: [
          "Which raw material lots are consumed fastest in active batches?",
          "Show worker moulding performance for this week.",
          "How much finished brick stock is ready for sale?",
        ],
      };

    case "workers":
      return {
        content:
          "### Workers, Wages & Peshgi Advance Overview (Preview)\n\nHere is how the AI Agent summarizes workforce and advance ledger activity:\n\n- **Piece-Rate Work Logs**: Daily work entries capture bricks moulded, carried, or loaded per worker category.\n- **Peshgi Advance Balances**: Workers with high outstanding advances can be flagged automatically before weekly payout runs.\n- **Settlement Readiness**: Weekly payment tabs reconcile gross piece-rate wages minus advance deductions.\n\n*Once Pinecone indexes worker ledger embeddings, you can ask for specific worker names, weekly payout totals, or advance recovery timelines.*",
        metrics: [
          { label: "Module Scope", value: "Workers & Wages", tone: "info" },
          { label: "Ledger Type", value: "Peshgi + Weekly Pay", tone: "warning" },
          { label: "Index Namespace", value: "worker-ledger", tone: "default" },
        ],
        citations: [
          {
            id: "cit-wrk-1",
            title: "Worker Advance & Weekly Payment Ledger",
            module: "workers",
            namespace: "worker-ledger",
            recordRef: "Workers • Advances & Settlements",
            snippet:
              "Maintains running Peshgi balances, daily work quantities, and weekly settlement history.",
            score: 0.94,
            href: "/workers",
          },
        ],
        followUps: [
          "Summarize weekly settlement readiness for moulding teams.",
          "What is today's moulding output across active workers?",
          "Show expense breakdown for labor vs raw materials.",
        ],
      };

    case "inventory":
      return {
        content:
          "### Inventory, Coal & Brick Stock Status (Preview)\n\nThe RAG agent checks both **raw material lots** (coal, sand, clay) and **finished brick stock** by grade:\n\n- **Raw Material Reserves**: Tracks incoming supplier lots, current remaining weight/units, and batch consumption rate.\n- **Finished Goods Stock**: Separates Class I (Awwal), Class II (Doyam), and broken/jhama bricks ready for dispatch.\n- **Reorder Watch**: Highlights materials nearing threshold levels before firing schedules are impacted.\n\n*Connect the backend Pinecone sync to query exact tonnage of coal remaining and grade-wise brick availability.*",
        metrics: [
          { label: "Module Scope", value: "Inventory & Materials", tone: "success" },
          { label: "Tracked Items", value: "Coal + Brick Grades", tone: "info" },
          { label: "Index Namespace", value: "stock-materials", tone: "default" },
        ],
        citations: [
          {
            id: "cit-inv-1",
            title: "Finished Brick & Stock Summary",
            module: "inventory",
            namespace: "stock-materials",
            recordRef: "Inventory • Stock Balance",
            snippet:
              "Real-time stock ledger across finished brick grades and raw kiln inputs.",
            score: 0.93,
            href: "/inventory",
          },
          {
            id: "cit-inv-2",
            title: "Material Purchases & Supplier Lots",
            module: "inventory",
            namespace: "stock-materials",
            recordRef: "Materials • Lot Catalogue",
            snippet:
              "Supplier-wise coal and clay procurement records with unit cost tracking.",
            score: 0.87,
            href: "/materials",
          },
        ],
        followUps: [
          "Are any pending sales orders waiting on Class I bricks?",
          "Which batches consumed the most coal recently?",
          "Show recent transport dispatches from yard stock.",
        ],
      };

    case "payments":
      return {
        content:
          "### Payments, Receipts & Receivables Summary (Preview)\n\nFinancial queries combine **customer payment receipts**, **allocations against orders**, and **pending balances**:\n\n- **Payment Modes**: Breaks down Cash, UPI, and Bank Transfer receipts logged in the register.\n- **Pending Receivables**: Identifies customers with open balances across delivered brick orders.\n- **Allocation Audit**: Confirms whether incoming receipts have been allocated to specific sales invoices.\n\n*When the backend RAG API is wired up, you can ask exact questions like \"How much did Party X pay this month?\" or \"Total UPI collections this week.\"*",
        metrics: [
          { label: "Module Scope", value: "Payments & Ledger", tone: "warning" },
          { label: "Focus", value: "Receipts & Dues", tone: "info" },
          { label: "Index Namespace", value: "payment-ledger", tone: "default" },
        ],
        citations: [
          {
            id: "cit-pay-1",
            title: "Payments & Invoice Allocation Register",
            module: "payments",
            namespace: "payment-ledger",
            recordRef: "Payments • Allocations",
            snippet:
              "Tracks customer receipts, payment modes, and order-level balance settlement.",
            score: 0.95,
            href: "/payments",
          },
          {
            id: "cit-pay-2",
            title: "Financial & Settlement Reports",
            module: "payments",
            namespace: "payment-ledger",
            recordRef: "Reports • Payment Summary",
            snippet:
              "Aggregated date-range payment receipts and customer ledger summaries.",
            score: 0.86,
            href: "/reports",
          },
        ],
        followUps: [
          "Show recent brick sales orders and pending dispatches.",
          "Summarize worker wage payouts vs customer collections.",
          "Give me an end-to-end operational summary of our kiln.",
        ],
      };

    case "sales":
      return {
        content:
          "### Sales Orders & Customer Activity (Preview)\n\nSales retrieval brings together **order pipelines, brick grade demand, and customer ledgers**:\n\n- **Order Fulfillment**: Separates pending orders from partially or fully dispatched deliveries.\n- **Brick Grade Mix**: Highlights which brick types and grades are driving current demand.\n- **Customer Standing**: Cross-references order value against recorded payment receipts.\n\n*Live order IDs, customer names, and ₹ totals will populate automatically once the RAG backend is enabled.*",
        metrics: [
          { label: "Module Scope", value: "Sales & Customers", tone: "info" },
          { label: "Pipeline", value: "Orders → Dispatch", tone: "success" },
          { label: "Index Namespace", value: "sales-orders", tone: "default" },
        ],
        citations: [
          {
            id: "cit-sal-1",
            title: "Sales Orders & Customer Directory",
            module: "sales",
            namespace: "sales-orders",
            recordRef: "Sales • Order Ledger",
            snippet:
              "Stores customer brick orders, quantities, unit pricing, and fulfillment state.",
            score: 0.94,
            href: "/sales",
          },
        ],
        followUps: [
          "Summarize pending customer payments and top overdue accounts.",
          "How many transport trips are scheduled for recent orders?",
          "Check finished brick stock available for new orders.",
        ],
      };

    case "transport":
      return {
        content:
          "### Transport & Delivery Trips Overview (Preview)\n\nFleet and logistics retrieval tracks **brick deliveries from kiln yard to customer sites**:\n\n- **Trip Status**: Monitors scheduled, in-transit, and completed vehicle trips.\n- **Load Reconciliation**: Matches dispatched brick quantities with sales orders and challans.\n- **Freight & Fuel Costs**: Tracks per-trip transport charges for accurate delivery margins.\n\n*Once connected to your RAG index, ask about specific vehicle numbers, driver trips, or pending deliveries.*",
        metrics: [
          { label: "Module Scope", value: "Transport & Trips", tone: "info" },
          { label: "Index Namespace", value: "fleet-trips", tone: "default" },
        ],
        citations: [
          {
            id: "cit-trp-1",
            title: "Transport & Trip Dispatch Register",
            module: "transport",
            namespace: "fleet-trips",
            recordRef: "Transport • Trip Logs",
            snippet:
              "Records vehicle dispatches, delivery destinations, brick loads, and freight charges.",
            score: 0.92,
            href: "/transport",
          },
        ],
        followUps: [
          "Show recent sales orders awaiting dispatch.",
          "Check finished brick stock ready at the kiln yard.",
          "Give me an end-to-end operational summary of our kiln.",
        ],
      };

    default:
      return {
        content:
          "### BrickSetu Cross-Module Operational Briefing (Preview)\n\nYour query **\"" +
          request.query.trim() +
          "\"** was routed across all indexed BrickSetu namespaces:\n\n1. **Kiln Production**: Monitors active batches from moulding through firing and unloading.\n2. **Workforce & Wages**: Tracks daily piece-rate logs, Peshgi advances, and weekly settlements.\n3. **Stock & Materials**: Balances raw coal/clay inventory against finished brick grades.\n4. **Sales, Payments & Transport**: Connects customer orders, cash/UPI receipts, and delivery trips.\n\nThe frontend chat workspace is ready. Next, when you implement the backend with **RAG + Pinecone**, this response will stream real database-grounded insights and exact record citations.",
        metrics: [
          { label: "Search Scope", value: "All 6 Modules", tone: "info" },
          { label: "UI Mode", value: "Frontend Preview", tone: "warning" },
          { label: "Backend Hook", value: "Ready for RAG", tone: "success" },
        ],
        citations: [
          {
            id: "cit-all-1",
            title: "Kiln Operations Executive Summary",
            module: "production",
            namespace: "bricksetu-all",
            recordRef: "Dashboard • Global Context",
            snippet:
              "Unified operational snapshot spanning batches, workers, stock, and cashflow.",
            score: 0.92,
            href: "/dashboard",
          },
          {
            id: "cit-all-2",
            title: "Financial & Operational Reports",
            module: "payments",
            namespace: "bricksetu-all",
            recordRef: "Reports • Analytics",
            snippet:
              "Structured summaries for production output, worker settlements, inventory, and sales.",
            score: 0.87,
            href: "/reports",
          },
        ],
        followUps: [
          "What is happening across active kiln batches today?",
          "Which workers have the highest pending Peshgi advance balances right now?",
          "Check current coal reserves and finished brick stock by grade.",
        ],
      };
  }
}

function inferDomainFromQuery(
  queryLower: string,
  selectedDomain: KnowledgeDomain,
): KnowledgeDomain {
  if (selectedDomain !== "all") {
    return selectedDomain;
  }

  if (
    /batch|kiln|bhatti|भट्टी|mould|firing|production|brick type|grade|unloading/.test(
      queryLower,
    )
  ) {
    return "production";
  }
  if (
    /worker|labour|labor|wage|peshgi|advance|settlement|salary|team/.test(
      queryLower,
    )
  ) {
    return "workers";
  }
  if (
    /coal|clay|sand|material|inventory|stock|supplier|lot|reserve/.test(
      queryLower,
    )
  ) {
    return "inventory";
  }
  if (/payment|due|overdue|upi|cash|receipt|ledger|balance|paid/.test(queryLower)) {
    return "payments";
  }
  if (/sale|order|customer|buyer|party|invoice|revenue/.test(queryLower)) {
    return "sales";
  }
  if (/transport|trip|truck|tractor|vehicle|dispatch|delivery|driver/.test(queryLower)) {
    return "transport";
  }

  return "all";
}

