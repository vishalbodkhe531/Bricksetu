import { NextRequest, NextResponse } from "next/server";
import { requireAdminAiUser } from "@/lib/ai/auth-guard";
import { handleAiRouteError } from "@/lib/ai/http-error";
import { messageFeedbackSchema } from "@/features/ai-agent/schemas/ai-agent.schema";
import { updateDbMessageFeedback } from "@/features/ai-agent/services/ai-conversation.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const user = await requireAdminAiUser();
    const { id } = await params;
    const body = await req.json();
    const parsed = messageFeedbackSchema.parse(body);

    const updated = await updateDbMessageFeedback({
      messageId: id,
      businessUnitId: user.organization_id,
      userId: user.id,
      feedback: parsed.feedback,
    });

    return NextResponse.json({ updated });
  } catch (error) {
    return handleAiRouteError(
      "PATCH /api/ai-agent/messages/[id]/feedback",
      error,
    );
  }
}

