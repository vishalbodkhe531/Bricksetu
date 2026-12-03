import { prisma } from '@/lib/prisma';
import type { CreateConsumptionInput } from '../schemas/consumption.schema';

export class ConsumptionValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConsumptionValidationError';
  }
}

function roundToThreeDecimals(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export async function getBatchConsumption(batchId: string, organizationId: string) {
  // Ensure batch exists & belongs to org
  const batch = await prisma.batches.findFirst({
    where: { id: batchId, business_unit_id: organizationId },
  });

  if (!batch) {
    throw new ConsumptionValidationError('Batch not found');
  }

  const list = await prisma.consumption.findMany({
    where: { batch_id: batchId, business_unit_id: organizationId },
    include: {
      lots: {
        include: {
          catalogue: {
            include: {
              material_units: true,
            },
          },
        },
      },
    },
    orderBy: { consumption_date: 'desc' },
  });

  return list.map((c: any) => ({
    id: c.id,
    batch_id: c.batch_id,
    material_lot_id: c.material_lot_id,
    consumption_date: c.consumption_date.toISOString().split('T')[0],
    quantity: Number(c.quantity),
    cost_paise: Number(c.cost_paise),
    notes: c.notes,
    created_at: c.created_at.toISOString(),
    material_name: c.lots?.catalogue?.name ?? 'Unknown Material',
    material_unit: c.lots?.catalogue?.material_units?.name ?? 'Unit',
    lot_number: c.lots?.lot_number ?? '',
  }));
}

export async function createBatchConsumption(
  batchId: string,
  organizationId: string,
  createdBy: string,
  input: CreateConsumptionInput
) {
  const rawQty = Number(input.quantity);
  const requestedQty = roundToThreeDecimals(rawQty);
  if (!Number.isFinite(rawQty) || rawQty <= 0 || requestedQty <= 0) {
    throw new ConsumptionValidationError('Quantity must be greater than zero / प्रमाण ० पेक्षा जास्त असणे आवश्यक आहे');
  }

  const batch = await prisma.batches.findFirst({
    where: { id: batchId, business_unit_id: organizationId },
  });

  if (!batch) {
    throw new ConsumptionValidationError('Batch not found');
  }

  let isCustomAdHoc = false;
  let lot: any = null;

  if (input.material_lot_id) {
    lot = await prisma.lots.findFirst({
      where: { id: input.material_lot_id, business_unit_id: organizationId },
      include: {
        catalogue: {
          include: {
            material_units: true,
          },
        },
      },
    });

    if (!lot) {
      // Check if the provided ID was a purchase_id linked to a lot
      lot = await prisma.lots.findFirst({
        where: { purchase_id: input.material_lot_id, business_unit_id: organizationId },
        include: {
          catalogue: {
            include: {
              material_units: true,
            },
          },
        },
      });
    }

    if (!lot) {
      throw new ConsumptionValidationError('Selected purchase lot not found / निवडलेला लॉट सापडला नाही');
    }

    if (input.material_id && lot.material_id !== input.material_id) {
      throw new ConsumptionValidationError('Selected lot does not belong to the chosen material');
    }
  } else if (input.material_id) {
    // Catalogue material selected without explicit lot ID — pick an available lot
    const material = await prisma.catalogue.findFirst({
      where: { id: input.material_id, business_unit_id: organizationId },
      include: { material_units: true },
    });

    if (!material) {
      throw new ConsumptionValidationError('Material not found / साहित्य सापडले नाही');
    }

    const materialLots = await prisma.lots.findMany({
      where: {
        material_id: input.material_id,
        business_unit_id: organizationId,
        available_quantity: { gt: 0 },
      },
      include: {
        catalogue: {
          include: {
            material_units: true,
          },
        },
      },
      orderBy: [{ received_date: 'desc' }, { created_at: 'desc' }],
    });

    const totalAvailable = roundToThreeDecimals(
      materialLots.reduce((sum, item) => sum + Number(item.available_quantity || 0), 0)
    );
    const unitLabel = material.material_units?.name ?? 'Unit';

    if (totalAvailable <= 0 || materialLots.length === 0) {
      throw new ConsumptionValidationError(
        `No stock remaining for ${material.name}. Please add a purchase first. / या साहित्याचा साठा उपलब्ध नाही (0 ${unitLabel}).`
      );
    }

    if (requestedQty > totalAvailable) {
      throw new ConsumptionValidationError(
        `Entered quantity (${requestedQty} ${unitLabel}) exceeds total remaining stock (${totalAvailable} ${unitLabel}). / वापरलेले प्रमाण शिल्लक साठ्यापेक्षा (${totalAvailable} ${unitLabel}) जास्त असू शकत नाही.`
      );
    }

    // Prefer a lot that can cover the full requested quantity
    lot = materialLots.find((item) => Number(item.available_quantity) >= requestedQty) || materialLots[0];
  } else if (input.material_name && input.material_name.trim()) {
    // Custom ad-hoc material mode ("+ Add Other")
    isCustomAdHoc = true;
    const trimmedName = input.material_name.trim();

    const existingMat = await prisma.catalogue.findFirst({
      where: {
        business_unit_id: organizationId,
        name: { equals: trimmedName, mode: 'insensitive' },
      },
      include: { material_units: true },
    });

    let materialId: string;
    if (existingMat) {
      materialId = existingMat.id;
      // If existing catalogue material has lots with stock, use them & enforce stock rules;
      // if it has existing lots that are all exhausted, prevent negative stock!
      const existingLots = await prisma.lots.findMany({
        where: {
          material_id: materialId,
          business_unit_id: organizationId,
        },
        include: {
          catalogue: {
            include: {
              material_units: true,
            },
          },
        },
        orderBy: [{ received_date: 'desc' }, { created_at: 'desc' }],
      });

      if (existingLots.length > 0) {
        isCustomAdHoc = false;
        const availableLots = existingLots.filter((l) => Number(l.available_quantity) > 0);
        const totalAvailable = roundToThreeDecimals(
          availableLots.reduce((sum, l) => sum + Number(l.available_quantity || 0), 0)
        );
        const unitLabel = existingMat.material_units?.name ?? 'Unit';

        if (totalAvailable <= 0) {
          throw new ConsumptionValidationError(
            `No stock remaining for ${existingMat.name}. Please add a purchase first. / या साहित्याचा साठा उपलब्ध नाही.`
          );
        }
        if (requestedQty > totalAvailable) {
          throw new ConsumptionValidationError(
            `Entered quantity (${requestedQty} ${unitLabel}) exceeds total remaining stock (${totalAvailable} ${unitLabel}).`
          );
        }
        lot = availableLots.find((l) => Number(l.available_quantity) >= requestedQty) || availableLots[0];
      }
    } else {
      const unitName = (input.material_unit || 'Unit').trim() || 'Unit';
      const unitCode = unitName.toUpperCase().replace(/\s+/g, '_');
      let unit = await prisma.material_units.findUnique({
        where: { code: unitCode },
      });

      if (!unit) {
        unit = await prisma.material_units.create({
          data: {
            code: unitCode,
            name: unitName,
          },
        });
      }

      const newMat = await prisma.catalogue.create({
        data: {
          business_unit_id: organizationId,
          code: `MAT-${Date.now()}`,
          name: trimmedName,
          unit_id: unit.id,
          reorder_level: 0,
        },
        include: { material_units: true },
      });
      materialId = newMat.id;
    }

    if (isCustomAdHoc && !lot) {
      const defaultRatePaise = input.unit_cost_rupees ? Math.round(input.unit_cost_rupees * 100) : 0;
      lot = await prisma.lots.create({
        data: {
          business_unit_id: organizationId,
          material_id: materialId,
          lot_number: `LOT-${Date.now().toString().slice(-6)}`,
          initial_quantity: requestedQty,
          available_quantity: requestedQty,
          unit_cost_paise: BigInt(defaultRatePaise),
          received_date: new Date(input.consumption_date),
        },
        include: {
          catalogue: {
            include: {
              material_units: true,
            },
          },
        },
      });
    }
  } else {
    throw new ConsumptionValidationError('Please select a material or lot / कृपया साहित्य निवडा');
  }

  const availableQty = roundToThreeDecimals(Number(lot.available_quantity || 0));
  const unitLabel = lot.catalogue?.material_units?.name ?? input.material_unit ?? 'Unit';

  if (availableQty <= 0) {
    throw new ConsumptionValidationError(
      `No stock remaining in selected lot #${lot.lot_number}. / निवडलेल्या लॉटमध्ये साठा शिल्लक नाही.`
    );
  }

  if (rawQty > availableQty || requestedQty > availableQty) {
    throw new ConsumptionValidationError(
      `Entered quantity (${rawQty} ${unitLabel}) exceeds remaining stock (${availableQty} ${unitLabel}) in lot #${lot.lot_number}. / वापरलेले प्रमाण उपलब्ध साठ्यापेक्षा (${availableQty} ${unitLabel}) जास्त असू शकत नाही.`
    );
  }

  const unitCostPaise =
    input.unit_cost_rupees !== undefined && input.unit_cost_rupees !== null && input.unit_cost_rupees > 0
      ? Math.round(input.unit_cost_rupees * 100)
      : Number(lot.unit_cost_paise);

  const costPaise = BigInt(Math.round(requestedQty * unitCostPaise));

  return await prisma.$transaction(async (tx) => {
    // 1. Atomically verify and deduct from lot available_quantity (guards against race conditions)
    const deducted = await tx.lots.updateMany({
      where: {
        id: lot.id,
        business_unit_id: organizationId,
        available_quantity: { gte: requestedQty },
      },
      data: {
        available_quantity: { decrement: requestedQty },
      },
    });

    if (deducted.count === 0) {
      throw new ConsumptionValidationError(
        `Insufficient stock in lot #${lot.lot_number}. Available: ${availableQty} ${unitLabel}. / लॉटमध्ये पुरेसा साठा उपलब्ध नाही.`
      );
    }

    // 2. Create consumption record
    const consumption = await tx.consumption.create({
      data: {
        business_unit_id: organizationId,
        batch_id: batchId,
        material_lot_id: lot.id,
        consumption_date: new Date(input.consumption_date),
        quantity: requestedQty,
        cost_paise: costPaise,
        notes: input.notes ?? null,
        created_by: createdBy,
      },
    });

    return {
      id: consumption.id,
      batch_id: consumption.batch_id,
      material_lot_id: consumption.material_lot_id,
      consumption_date: consumption.consumption_date.toISOString().split('T')[0],
      quantity: Number(consumption.quantity),
      cost_paise: Number(consumption.cost_paise),
      notes: consumption.notes,
      created_at: consumption.created_at.toISOString(),
      material_name: lot.catalogue?.name ?? input.material_name ?? 'Unknown Material',
      material_unit: unitLabel,
      lot_number: lot.lot_number,
    };
  });
}
