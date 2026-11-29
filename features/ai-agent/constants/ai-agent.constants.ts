import type {
  ChatConversation,
  KnowledgeDomain,
  QuickPromptTemplate,
} from "../types/ai-agent.types";

export interface DomainOption {
  id: KnowledgeDomain;
  label: string;
  shortLabel: string;
  description: string;
  namespace: string;
}

export const KNOWLEDGE_DOMAINS: DomainOption[] = [
  {
    id: "all",
    label: "All Kiln Modules",
    shortLabel: "All Modules",
    description: "Cross-module RAG search across the entire BrickSetu operation",
    namespace: "bricksetu-all",
  },
  {
    id: "production",
    label: "Production (भट्टी)",
    shortLabel: "Production",
    description: "Active kiln batches, moulding logs, firing stages & brick yield",
    namespace: "kiln-batches",
  },
  {
    id: "workers",
    label: "Workers & Wages",
    shortLabel: "Workers",
    description: "Piece-rate work logs, Peshgi advances, weekly pay & settlements",
    namespace: "worker-ledger",
  },
  {
    id: "inventory",
    label: "Inventory & Coal",
    shortLabel: "Inventory",
    description: "Finished brick grades, coal lots, clay stock & low-stock alerts",
    namespace: "stock-materials",
  },
  {
    id: "sales",
    label: "Sales & Customers",
    shortLabel: "Sales",
    description: "Customer orders, dispatches, party balances & brick pricing",
    namespace: "sales-orders",
  },
  {
    id: "payments",
    label: "Payments & Ledger",
    shortLabel: "Payments",
    description: "Receipts, pending dues, cash/UPI allocations & expense ledger",
    namespace: "payment-ledger",
  },
  {
    id: "transport",
    label: "Transport & Trips",
    shortLabel: "Transport",
    description: "Vehicle trips, delivery challans, fuel logs & route status",
    namespace: "fleet-trips",
  },
];

export const QUICK_PROMPT_TEMPLATES: QuickPromptTemplate[] = [
  {
    id: "kiln-pulse",
    title: "Today's Kiln Pulse",
    prompt: "What is happening across active kiln batches and production today?",
    domain: "production",
    badge: "Production",
  },
  {
    id: "worker-peshgi",
    title: "Peshgi & Wage Summary",
    prompt: "Which workers have the highest pending Peshgi advance balances right now?",
    domain: "workers",
    badge: "Workers",
  },
  {
    id: "coal-stock",
    title: "Coal & Stock Alerts",
    prompt: "Check current coal reserves and finished brick stock by grade.",
    domain: "inventory",
    badge: "Inventory",
  },
  {
    id: "pending-dues",
    title: "Pending Customer Dues",
    prompt: "Summarize pending customer payments and top overdue sales accounts.",
    domain: "payments",
    badge: "Payments",
  },
  {
    id: "sales-dispatch",
    title: "Recent Orders & Dispatch",
    prompt: "Show recent brick sales orders and pending transport dispatches.",
    domain: "sales",
    badge: "Sales",
  },
  {
    id: "full-brief",
    title: "Executive Kiln Briefing",
    prompt: "Give me an end-to-end operational summary of what is going on in our kiln.",
    domain: "all",
    badge: "Overview",
  },
];

export const RAG_THINKING_STEPS = [
  "Embedding query for semantic retrieval...",
  "Searching Pinecone kiln namespaces...",
  "Cross-checking operational records...",
  "Preparing grounded response...",
];

export const INITIAL_CONVERSATIONS: ChatConversation[] = [
  {
    id: "conv-welcome-briefing",
    title: "Daily Kiln Operations Briefing",
    domain: "all",
    createdAt: "2026-11-29T09:00:00.000Z",
    updatedAt: "2026-11-29T09:01:00.000Z",
    pinned: true,
    messages: [
      {
        id: "msg-welcome-user",
        role: "user",
        content:
          "Give me a quick overview of how the AI Agent will help monitor our brick kiln operations.",
        createdAt: "2026-11-29T09:00:00.000Z",
        domain: "all",
        status: "complete",
      },
      {
        id: "msg-welcome-assistant",
        role: "assistant",
        content:
          "Welcome to the **BrickSetu AI Agent** workspace. Once connected to your RAG + Pinecone backend, I will index and retrieve live context across every module in your kiln:\n\n- **Production & Batches (भट्टी)**: Track active kiln rounds, daily moulding output, firing stages, and grade-wise yield.\n- **Workers & Peshgi Ledger**: Instantly query piece-rate earnings, advance balances, and weekly settlement readiness.\n- **Materials & Inventory**: Monitor coal consumption per batch, clay reserves, and finished brick stock.\n- **Sales, Payments & Transport**: Surface pending customer dues, order fulfillment status, and vehicle trip logs.\n\nTry clicking any prompt card or typing a question below to preview the conversational flow and source citation layout.",
        createdAt: "2026-11-29T09:01:00.000Z",
        domain: "all",
        status: "complete",
        metrics: [
          { label: "Indexed Modules", value: "6 Active", tone: "success" },
          { label: "Vector Store", value: "Pinecone Ready", tone: "info" },
          { label: "Retrieval Mode", value: "Hybrid RAG", tone: "default" },
        ],
        citations: [
          {
            id: "cit-overview-1",
            title: "Kiln Operations Executive Summary",
            module: "production",
            namespace: "kiln-batches",
            recordRef: "Dashboard • Live Feed",
            snippet:
              "Aggregates active firing rounds, daily moulded bricks, worker counts, and cash receipts.",
            score: 0.96,
            href: "/dashboard",
          },
          {
            id: "cit-overview-2",
            title: "Workers & Peshgi Settlement Register",
            module: "workers",
            namespace: "worker-ledger",
            recordRef: "Workers • Advance Ledger",
            snippet:
              "Tracks piece-rate production wages against issued advances and weekly payouts.",
            score: 0.91,
            href: "/workers",
          },
        ],
        followUps: [
          "What is happening across active kiln batches today?",
          "Check current coal reserves and finished brick stock by grade.",
          "Summarize pending customer payments and top overdue sales accounts.",
        ],
        feedback: null,
      },
    ],
  },
];

