import { NextRequest, NextResponse } from "next/server";
import { requireAdminAiUser } from "@/lib/ai/auth-guard";
import { handleAiRouteError } from "@/lib/ai/http-error";
import { createConversationSchema } from "@/features/ai-agent/schemas/ai-agent.schema";
import {
  createDbConversation,
  listUserConversations,
} from "@/features/ai-agent/services/ai-conversation.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireAdminAiUser();
    const result = await listUserConversations(user.organization_id, user.id);
    return NextResponse.json(result);
  } catch (error) {
    return handleAiRouteError("GET /api/ai-agent/conversations", error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAdminAiUser();
    const rawBody = await req.json().catch(() => ({}));
    const parsed = createConversationSchema.parse(rawBody);

    const conversation = await createDbConversation({
      businessUnitId: user.organization_id,
      userId: user.id,
      title: parsed.title,
      domain: parsed.domain,
    });

    return NextResponse.json({ conversation }, { status: 201 });
  } catch (error) {
    return handleAiRouteError("POST /api/ai-agent/conversations", error);
  }
}

