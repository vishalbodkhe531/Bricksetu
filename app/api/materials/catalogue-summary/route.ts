import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { MaterialSelectorService } from "@/features/production/services/material-selector.service";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const summary = await MaterialSelectorService.getCatalogueSummary(
      user.organization_id
    );

    return NextResponse.json(summary);
  } catch (error: any) {
    console.error("[GET /api/materials/catalogue-summary]", error);
    return NextResponse.json(
      { error: error.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

