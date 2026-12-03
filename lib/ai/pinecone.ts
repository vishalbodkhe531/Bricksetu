import {
  Pinecone,
  type Index,
  type RecordMetadata,
} from "@pinecone-database/pinecone";
import { getAiConfig } from "./env";
import { AiServiceError } from "./errors";
import { generateEmbeddings, generateQueryEmbedding } from "./gemini";

export type BrickSetuVectorModule =
  | "production"
  | "workers"
  | "inventory"
  | "sales"
  | "payments"
  | "transport";

export interface BrickSetuVectorMetadata extends RecordMetadata {
  business_unit_id: string;
  module: BrickSetuVectorModule;
  namespace_label: string;
  title: string;
  record_ref: string;
  href: string;
  snippet: string;
  updated_at: string;
}

export interface KnowledgeIndexItem {
  id: string;
  metadata: BrickSetuVectorMetadata;
}

export interface KnowledgeSearchMatch {
  id: string;
  score: number;
  metadata: BrickSetuVectorMetadata;
}

type IndexModeInfo =
  | { mode: "document"; embedField: string }
  | { mode: "vector" };

const globalForPinecone = globalThis as unknown as {
  pineconeClient?: Pinecone;
  pineconeApiKey?: string;
  pineconeIndexModeCache?: Map<string, IndexModeInfo>;
};

function getPineconeClient(): Pinecone {
  const { pineconeApiKey } = getAiConfig();
  if (
    !globalForPinecone.pineconeClient ||
    globalForPinecone.pineconeApiKey !== pineconeApiKey
  ) {
    globalForPinecone.pineconeClient = new Pinecone({ apiKey: pineconeApiKey });
    globalForPinecone.pineconeApiKey = pineconeApiKey;
    globalForPinecone.pineconeIndexModeCache = new Map();
  }
  return globalForPinecone.pineconeClient;
}

export function getTenantNamespace(businessUnitId: string): string {
  return `bu-${businessUnitId}`;
}

export function getPineconeIndex(
  businessUnitId: string,
): Index<BrickSetuVectorMetadata> {
  const { pineconeIndexName, pineconeHost } = getAiConfig();
  const pc = getPineconeClient();

  return pc.index<BrickSetuVectorMetadata>({
    name: pineconeIndexName,
    host: pineconeHost,
    namespace: getTenantNamespace(businessUnitId),
  });
}

async function resolveIndexMode(): Promise<IndexModeInfo> {
  const { pineconeIndexName } = getAiConfig();
  const pc = getPineconeClient();

  if (!globalForPinecone.pineconeIndexModeCache) {
    globalForPinecone.pineconeIndexModeCache = new Map();
  }

  const cached = globalForPinecone.pineconeIndexModeCache.get(pineconeIndexName);
  if (cached) return cached;

  try {
    const desc = await pc.describeIndex(pineconeIndexName);
    const fields = desc.schema?.fields;

    if (fields && typeof fields === "object") {
      // Prefer 'chunk_text' if present, otherwise find first field with integrated embedding
      const fieldEntries = Object.entries(fields);
      const hasEmbed = (cfg: unknown) =>
        Boolean(
          cfg &&
            typeof cfg === "object" &&
            "embed" in cfg &&
            (cfg as { embed?: unknown }).embed,
        );

      const embedEntry =
        fieldEntries.find(([key, cfg]) => key === "chunk_text" && hasEmbed(cfg)) ??
        fieldEntries.find(([, cfg]) => hasEmbed(cfg));

      const info: IndexModeInfo = {
        mode: "document",
        embedField: embedEntry ? embedEntry[0] : "chunk_text",
      };
      globalForPinecone.pineconeIndexModeCache.set(pineconeIndexName, info);
      return info;
    }

    const info: IndexModeInfo = { mode: "vector" };
    globalForPinecone.pineconeIndexModeCache.set(pineconeIndexName, info);
    return info;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error ?? "");
    throw new AiServiceError(
      `Unable to inspect Pinecone index "${pineconeIndexName}": ${msg}`,
      502,
      "PINECONE_INDEX_ERROR",
    );
  }
}

function buildTenantFilter(
  businessUnitId: string,
  module?: BrickSetuVectorModule | "all",
): Record<string, unknown> {
  const filter: Record<string, unknown> = {
    business_unit_id: { $eq: businessUnitId },
  };
  if (module && module !== "all") {
    filter.module = { $eq: module };
  }
  return filter;
}

export async function indexKnowledgeItems(
  businessUnitId: string,
  items: KnowledgeIndexItem[],
  batchSize: number = 40,
): Promise<number> {
  if (items.length === 0) return 0;

  const modeInfo = await resolveIndexMode();
  const index = getPineconeIndex(businessUnitId);
  let totalUpserted = 0;

  if (modeInfo.mode === "document") {
    for (let i = 0; i < items.length; i += batchSize) {
      const batch = items.slice(i, i + batchSize);
      const documents = batch.map((item) => ({
        _id: item.id,
        title: item.metadata.title,
        [modeInfo.embedField]: item.metadata.snippet,
        business_unit_id: item.metadata.business_unit_id,
        module: item.metadata.module,
        namespace_label: item.metadata.namespace_label,
        record_ref: item.metadata.record_ref,
        href: item.metadata.href,
        updated_at: item.metadata.updated_at,
      }));

      await index.documents.upsert({ documents });
      totalUpserted += batch.length;
    }
    return totalUpserted;
  }

  // Classic vector index: generate embeddings with Gemini first
  const vectors = await generateEmbeddings(
    items.map((item) => item.metadata.snippet),
    "RETRIEVAL_DOCUMENT",
  );

  const records = items.map((item, idx) => ({
    id: item.id,
    values: vectors[idx],
    metadata: item.metadata,
  }));

  for (let i = 0; i < records.length; i += batchSize) {
    const batch = records.slice(i, i + batchSize);
    await index.upsert({ records: batch });
    totalUpserted += batch.length;
  }

  return totalUpserted;
}

export async function searchKnowledgeItems(params: {
  businessUnitId: string;
  query: string;
  module?: BrickSetuVectorModule | "all";
  topK?: number;
}): Promise<KnowledgeSearchMatch[]> {
  const modeInfo = await resolveIndexMode();
  const index = getPineconeIndex(params.businessUnitId);
  const filter = buildTenantFilter(params.businessUnitId, params.module);
  const topK = params.topK ?? 6;

  try {
    if (modeInfo.mode === "document") {
      const response = await index.documents.search({
        scoreBy: [
          {
            type: "embed",
            field: modeInfo.embedField,
            query: params.query.trim(),
          },
        ],
        topK,
        filter,
        includeFields: ["*"],
      });

      return (response.matches ?? []).map((match) => ({
        id: match._id,
        score: typeof match._score === "number" ? match._score : 0,
        metadata: {
          business_unit_id: String(
            match.business_unit_id ?? params.businessUnitId,
          ),
          module: (match.module as BrickSetuVectorModule) ?? "production",
          namespace_label: String(match.namespace_label ?? "bricksetu"),
          title: String(match.title ?? "Kiln Record"),
          record_ref: String(match.record_ref ?? "Pinecone Document"),
          href: String(match.href ?? "/dashboard"),
          snippet: String(match[modeInfo.embedField] ?? ""),
          updated_at: String(match.updated_at ?? ""),
        },
      }));
    }

    // Classic vector index path
    const queryVector = await generateQueryEmbedding(params.query);
    const result = await index.query({
      vector: queryVector,
      topK,
      includeMetadata: true,
      filter,
    });

    return (result.matches ?? []).map((match) => ({
      id: match.id,
      score: match.score ?? 0,
      metadata: {
        business_unit_id: String(
          match.metadata?.business_unit_id ?? params.businessUnitId,
        ),
        module:
          (match.metadata?.module as BrickSetuVectorModule) ?? "production",
        namespace_label: String(match.metadata?.namespace_label ?? "bricksetu"),
        title: String(match.metadata?.title ?? "Kiln Record"),
        record_ref: String(match.metadata?.record_ref ?? "Pinecone Vector"),
        href: String(match.metadata?.href ?? "/dashboard"),
        snippet: String(match.metadata?.snippet ?? ""),
        updated_at: String(match.metadata?.updated_at ?? ""),
      },
    }));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error ?? "");
    if (/namespace not found|not found/i.test(message)) {
      return [];
    }
    if (/dimension/i.test(message)) {
      throw new AiServiceError(
        `Pinecone vector dimension mismatch. Check GEMINI_EMBEDDING_DIMENSION matches your Pinecone index dimension. (${message})`,
        500,
        "PINECONE_DIMENSION_MISMATCH",
      );
    }
    throw new AiServiceError(
      `Pinecone query failed: ${message}`,
      502,
      "PINECONE_QUERY_FAILED",
    );
  }
}

export async function getTenantIndexStats(businessUnitId: string): Promise<{
  totalVectorCount: number;
}> {
  const index = getPineconeIndex(businessUnitId);
  try {
    const stats = await index.describeIndexStats();
    const ns = getTenantNamespace(businessUnitId);
    const count = stats.namespaces?.[ns]?.recordCount ?? 0;
    return { totalVectorCount: count };
  } catch {
    return { totalVectorCount: 0 };
  }
}
