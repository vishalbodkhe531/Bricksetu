import { NextRequest, NextResponse } from "next/server";
import { requireAdminAiUser } from "@/lib/ai/auth-guard";
import { handleAiRouteError } from "@/lib/ai/http-error";
import { updateConversationSchema } from "@/features/ai-agent/schemas/ai-agent.schema";
import {
  deleteDbConversation,
  updateDbConversation,
} from "@/features/ai-agent/services/ai-conversation.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const user = await requireAdminAiUser();
    const { id } = await params;

    if (!UUID_REGEX.test(id)) {
      return NextResponse.json({ updated: false });
    }

    const body = await req.json();
    const parsed = updateConversationSchema.parse(body);

    const updated = await updateDbConversation({
      id,
      businessUnitId: user.organization_id,
      userId: user.id,
      title: parsed.title,
      pinned: parsed.pinned,
      domain: parsed.domain,
    });

    return NextResponse.json({ updated });
  } catch (error) {
    return handleAiRouteError("PATCH /api/ai-agent/conversations/[id]", error);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const user = await requireAdminAiUser();
    const { id } = await params;

    if (!UUID_REGEX.test(id)) {
      return NextResponse.json({ deleted: false });
    }

    const deleted = await deleteDbConversation({
      id,
      businessUnitId: user.organization_id,
      userId: user.id,
    });

    return NextResponse.json({ deleted });
  } catch (error) {
    return handleAiRouteError("DELETE /api/ai-agent/conversations/[id]", error);
  }
}

