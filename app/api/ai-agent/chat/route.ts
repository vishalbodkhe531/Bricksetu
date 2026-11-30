import { NextRequest, NextResponse } from "next/server";
import { requireAdminAiUser } from "@/lib/ai/auth-guard";
import { handleAiRouteError } from "@/lib/ai/http-error";
import { chatRequestSchema } from "@/features/ai-agent/schemas/ai-agent.schema";
import { saveChatExchange } from "@/features/ai-agent/services/ai-conversation.service";
import { executeHybridRagQuery } from "@/features/ai-agent/services/ai-rag.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await requireAdminAiUser();
    const body = await req.json();
    const parsed = chatRequestSchema.parse(body);

    const ragResult = await executeHybridRagQuery({
      businessUnitId: user.organization_id,
      request: parsed,
      signal: req.signal,
    });

    const persisted = await saveChatExchange({
      conversationId: parsed.conversationId,
      businessUnitId: user.organization_id,
      userId: user.id,
      userQuery: parsed.query,
      domain: parsed.domain,
      assistantMessage: {
        content: ragResult.content,
        metrics: ragResult.metrics,
        citations: ragResult.citations,
        followUps: ragResult.followUps,
      },
    });

    return NextResponse.json({
      ...ragResult,
      conversationId: persisted.conversationId,
      userMessageId: persisted.userMessageId,
      assistantMessageId: persisted.assistantMessageId,
    });
  } catch (error) {
    return handleAiRouteError("POST /api/ai-agent/chat", error);
  }
}

