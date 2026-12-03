export type KnowledgeDomain =
  | "all"
  | "production"
  | "workers"
  | "inventory"
  | "sales"
  | "payments"
  | "transport";

export type MessageRole = "user" | "assistant";

export type MessageStatus = "complete" | "streaming" | "error";

export type MessageFeedback = "up" | "down" | null;

export interface CitationSource {
  id: string;
  title: string;
  module: Exclude<KnowledgeDomain, "all">;
  namespace: string;
  recordRef: string;
  snippet: string;
  score: number;
  href: string;
}

export interface ChatMetricHighlight {
  label: string;
  value: string;
  tone?: "default" | "success" | "warning" | "destructive" | "info";
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: string;
  domain: KnowledgeDomain;
  status: MessageStatus;
  metrics?: ChatMetricHighlight[];
  citations?: CitationSource[];
  followUps?: string[];
  feedback?: MessageFeedback;
}

export interface ChatConversation {
  id: string;
  title: string;
  domain: KnowledgeDomain;
  createdAt: string;
  updatedAt: string;
  pinned?: boolean;
  messages: ChatMessage[];
}

export interface QuickPromptTemplate {
  id: string;
  title: string;
  prompt: string;
  domain: KnowledgeDomain;
  badge: string;
}

export interface RagQueryRequest {
  conversationId: string;
  query: string;
  domain: KnowledgeDomain;
  history: Array<{ role: MessageRole; content: string }>;
}

export interface RagQueryResponse {
  content: string;
  metrics?: ChatMetricHighlight[];
  citations?: CitationSource[];
  followUps?: string[];
  conversationId?: string;
  userMessageId?: string;
  assistantMessageId?: string;
}

export interface AiAgentStatus {
  configured: boolean;
  missingKeys: string[];
  chatModel: string;
  embeddingModel: string;
  embeddingDimension: number;
  indexName: string | null;
  totalVectorCount: number;
  lastSync: {
    module: string;
    recordsIndexed: number;
    syncedAt: string;
    status: string;
  } | null;
}

export interface AiSyncResult {
  totalRecordsIndexed: number;
  byModule: Record<Exclude<KnowledgeDomain, "all">, number>;
  syncedAt: string;
}


