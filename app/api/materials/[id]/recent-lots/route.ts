import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { MaterialSelectorService } from "@/features/production/services/material-selector.service";

export const runtime = "nodejs";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: materialId } = await params;
    if (!materialId) {
      return NextResponse.json(
        { error: "Material ID is required" },
        { status: 400 }
      );
    }

    const lots = await MaterialSelectorService.getRecentLots(
      user.organization_id,
      materialId
    );

    return NextResponse.json(lots);
  } catch (error: any) {
    console.error("[GET /api/materials/[id]/recent-lots]", error);
    return NextResponse.json(
      { error: error.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

