import { prisma } from "@/lib/prisma";
import type {
  CatalogueSummaryItem,
  RecentLotItem,
} from "../types/production.types";

export class MaterialSelectorService {
  /**
   * Get all active materials with total available stock and total consumption stats
   * for the current organization (business_unit_id).
   */
  static async getCatalogueSummary(
    orgId: string
  ): Promise<CatalogueSummaryItem[]> {
    let materials = await prisma.catalogue.findMany({
      where: {
        business_unit_id: orgId,
        is_active: true,
      },
      include: {
        material_units: true,
        lots: {
          select: {
            id: true,
            available_quantity: true,
            consumption: {
              select: {
                quantity: true,
              },
            },
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    });

    // If no materials exist in catalogue yet for this org, ensure common fuel materials (Sawdust / लाकडी भुसा)
    if (materials.length === 0) {
      try {
        let brassUnit = await prisma.material_units.findFirst({
          where: {
            OR: [
              { code: "BRASS" },
              { name: { contains: "Brass", mode: "insensitive" } },
            ],
          },
        });

        if (!brassUnit) {
          brassUnit = await prisma.material_units.create({
            data: {
              code: "BRASS",
              name: "Brass",
            },
          });
        }

        await prisma.catalogue.create({
          data: {
            business_unit_id: orgId,
            code: `MAT-${Date.now()}`,
            name: "Sawdust / लाकडी भुसा",
            unit_id: brassUnit.id,
            reorder_level: 0,
            description: "Wood sawdust for kiln firing",
          },
        });

        materials = await prisma.catalogue.findMany({
          where: {
            business_unit_id: orgId,
            is_active: true,
          },
          include: {
            material_units: true,
            lots: {
              select: {
                id: true,
                available_quantity: true,
                consumption: {
                  select: {
                    quantity: true,
                  },
                },
              },
            },
          },
          orderBy: {
            name: "asc",
          },
        });
      } catch (err) {
        console.error("Error auto-ensuring catalogue material:", err);
      }
    }

    // Sort to prioritize Sawdust / लाकडी भुसा or common fuels first
    materials.sort((a, b) => {
      const isASawdust =
        a.name.toLowerCase().includes("sawdust") ||
        a.name.includes("लाकडी भुसा");
      const isBSawdust =
        b.name.toLowerCase().includes("sawdust") ||
        b.name.includes("लाकडी भुसा");
      if (isASawdust && !isBSawdust) return -1;
      if (!isASawdust && isBSawdust) return 1;
      return a.name.localeCompare(b.name);
    });

    return materials.map((item) => {
      let totalAvailable = 0;
      let totalConsumed = 0;
      let activeLotsCount = 0;

      for (const lot of item.lots) {
        const avail = Number(lot.available_quantity || 0);
        if (avail > 0) {
          totalAvailable += avail;
          activeLotsCount += 1;
        }

        if (lot.consumption && lot.consumption.length > 0) {
          for (const c of lot.consumption) {
            totalConsumed += Number(c.quantity || 0);
          }
        }
      }

      const unitName =
        item.material_units?.name || item.material_units?.code || "Unit";

      return {
        id: item.id,
        name: item.name,
        code: item.code,
        unit: unitName,
        total_available: totalAvailable,
        total_consumed: totalConsumed,
        active_lots_count: activeLotsCount,
      };
    });
  }

  /**
   * Get the 2 most recent purchase ledger records (or lots) for a specific material in the organization (date-wise).
   */
  static async getRecentLots(
    orgId: string,
    materialId: string
  ): Promise<RecentLotItem[]> {
    // 1. First, query the Purchase Ledger (purchases table) directly for this material
    const purchases = await prisma.purchases.findMany({
      where: {
        business_unit_id: orgId,
        material_id: materialId,
      },
      include: {
        suppliers: true,
        lots: {
          orderBy: [{ received_date: "desc" }, { created_at: "desc" }],
        },
      },
      orderBy: [
        { purchase_date: "desc" },
        { created_at: "desc" },
      ],
      take: 2,
    });

    if (purchases.length > 0) {
      return purchases.map((p) => {
        const lot = p.lots && p.lots.length > 0 ? p.lots[0] : null;
        const availQty = lot
          ? Number(lot.available_quantity || 0)
          : Number(p.quantity || 0);
        const unitCostPaise = Number(p.unit_price_paise || 0);
        const totalAmountPaise = Number(p.total_amount_paise || 0);

        return {
          id: lot ? lot.id : p.id,
          lot_id: lot ? lot.id : null,
          purchase_id: p.id,
          lot_number: lot ? lot.lot_number : p.purchase_number,
          purchase_number: p.purchase_number,
          received_date: p.purchase_date
            ? p.purchase_date.toISOString().split("T")[0]
            : new Date().toISOString().split("T")[0],
          initial_quantity: Number(p.quantity || 0),
          available_quantity: availQty,
          unit_cost_paise: unitCostPaise,
          total_amount_paise: totalAmountPaise,
          supplier_name: p.suppliers?.name || "Direct Purchase / थेट खरेदी",
          supplier_phone: p.suppliers?.phone || null,
        };
      });
    }

    // 2. Fallback: If no purchases in purchases table, query lots directly
    const lots = await prisma.lots.findMany({
      where: {
        business_unit_id: orgId,
        material_id: materialId,
      },
      include: {
        purchases: {
          include: {
            suppliers: true,
          },
        },
      },
      orderBy: [
        { received_date: "desc" },
        { created_at: "desc" },
      ],
      take: 2,
    });

    return lots.map((lot) => ({
      id: lot.id,
      lot_id: lot.id,
      purchase_id: lot.purchase_id,
      lot_number: lot.lot_number,
      received_date: lot.received_date
        ? lot.received_date.toISOString().split("T")[0]
        : new Date().toISOString().split("T")[0],
      initial_quantity: Number(lot.initial_quantity || 0),
      available_quantity: Number(lot.available_quantity || 0),
      unit_cost_paise: Number(lot.unit_cost_paise || 0),
      total_amount_paise:
        Number(lot.initial_quantity || 0) * Number(lot.unit_cost_paise || 0),
      purchase_number: lot.purchases?.purchase_number || null,
      supplier_name: lot.purchases?.suppliers?.name || "Direct Stock / थेट साठा",
      supplier_phone: lot.purchases?.suppliers?.phone || null,
    }));
  }
}


