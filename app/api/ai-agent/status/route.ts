import { NextResponse } from "next/server";
import { requireAdminAiUser } from "@/lib/ai/auth-guard";
import { getAiConfigStatus } from "@/lib/ai/env";
import { handleAiRouteError } from "@/lib/ai/http-error";
import { getTenantIndexStats } from "@/lib/ai/pinecone";
import { getLatestSyncLog } from "@/features/ai-agent/services/ai-indexer.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireAdminAiUser();
    const configStatus = getAiConfigStatus();

    const [indexStats, lastSync] = await Promise.all([
      configStatus.configured
        ? getTenantIndexStats(user.organization_id)
        : Promise.resolve({ totalVectorCount: 0 }),
      getLatestSyncLog(user.organization_id),
    ]);

    return NextResponse.json({
      ...configStatus,
      totalVectorCount: indexStats.totalVectorCount,
      lastSync: lastSync
        ? {
            module: lastSync.module,
            recordsIndexed: lastSync.records_indexed,
            syncedAt: lastSync.synced_at.toISOString(),
            status: lastSync.status,
          }
        : null,
    });
  } catch (error) {
    return handleAiRouteError("GET /api/ai-agent/status", error);
  }
}

