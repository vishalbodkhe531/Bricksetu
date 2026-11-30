import { NextRequest, NextResponse } from "next/server";
import { requireAdminAiUser } from "@/lib/ai/auth-guard";
import { handleAiRouteError } from "@/lib/ai/http-error";
import { syncRequestSchema } from "@/features/ai-agent/schemas/ai-agent.schema";
import { syncKnowledgeIndexForBusinessUnit } from "@/features/ai-agent/services/ai-indexer.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await requireAdminAiUser();
    const rawBody = await req.json().catch(() => ({}));
    const parsed = syncRequestSchema.parse(rawBody);

    const result = await syncKnowledgeIndexForBusinessUnit({
      businessUnitId: user.organization_id,
      domain: parsed.domain,
      triggeredBy: user.id,
    });

    return NextResponse.json(result);
  } catch (error) {
    return handleAiRouteError("POST /api/ai-agent/sync", error);
  }
}

