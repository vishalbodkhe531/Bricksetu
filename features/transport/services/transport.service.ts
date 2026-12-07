import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import type {
  BrickDelivery,
  BrickDeliveryStatus,
  BrickRateUnit,
  CreateBrickDeliveryInput,
  DeliveryPaymentMode,
  RecordDeliveryPaymentInput,
  TransportMode,
  Vehicle,
  VehicleInput,
} from '../types/transport.types';
import { calculateDecidedAmountPaise } from '../utils/brick-delivery-calculations';

type BrickDeliveryWithRelations = Prisma.brick_deliveriesGetPayload<{
  include: {
    batches: {
      select: {
        batch_number: true;
        brick_types: { select: { name: true } };
      };
    };
    vehicles: {
      select: {
        registration_number: true;
        driver_name: true;
      };
    };
    users: {
      select: { full_name: true };
    };
  };
}>;

type VehicleRow = Prisma.vehiclesGetPayload<Record<string, never>>;

function mapDelivery(d: BrickDeliveryWithRelations): BrickDelivery {
  const decidedAmount = Number(d.decided_amount_paise) / 100;
  const receivedAmount = Number(d.received_amount_paise) / 100;

  return {
    id: d.id,
    organization_id: d.business_unit_id,
    delivery_number: d.delivery_number,
    delivery_date: d.delivery_date.toISOString().split('T')[0],
    batch_id: d.batch_id,
    batch_number: d.batches?.batch_number ?? '—',
    brick_type_name: d.batches?.brick_types?.name ?? null,
    transport_mode: d.transport_mode as TransportMode,
    vehicle_id: d.vehicle_id,
    vehicle_registration: d.vehicles?.registration_number ?? null,
    customer_vehicle_number: d.customer_vehicle_number,
    driver_name: d.driver_name ?? d.vehicles?.driver_name ?? null,
    driver_rate: Number(d.driver_rate_paise ?? 0n) / 100,
    customer_name: d.customer_name,
    customer_phone: d.customer_phone,
    delivery_address: d.delivery_address,
    total_bricks: d.total_bricks,
    rate_unit: d.rate_unit as BrickRateUnit,
    decided_rate: Number(d.decided_rate_paise) / 100,
    decided_amount: decidedAmount,
    advance_amount: Number(d.advance_amount_paise) / 100,
    received_amount: receivedAmount,
    balance_amount: Math.max(0, Number((decidedAmount - receivedAmount).toFixed(2))),
    payment_mode: (d.payment_mode as DeliveryPaymentMode) ?? null,
    payment_reference: d.payment_reference,
    advance_payment_id: d.advance_payment_id,
    status: d.status as BrickDeliveryStatus,
    notes: d.notes,
    created_by_name: d.users?.full_name ?? null,
    created_at: d.created_at.toISOString(),
  };
}

async function resolvePaymentMethod(tx: Prisma.TransactionClient, modeCode: string) {
  const code = (modeCode || 'CASH').toUpperCase();
  let method = await tx.payment_methods.findFirst({ where: { code } });
  if (!method) {
    method = await tx.payment_methods.create({
      data: { code, name: code },
    });
  }
  return method;
}

export class TransportService {
  /**
   * List all vehicles for an organization
   */
  static async listVehicles(orgId: string): Promise<Vehicle[]> {
    const list = await prisma.vehicles.findMany({
      where: { business_unit_id: orgId, is_active: true },
      orderBy: { registration_number: 'asc' },
    });

    return list.map((v: VehicleRow) => ({
      id: v.id,
      organization_id: v.business_unit_id,
      registration_number: v.registration_number,
      driver_name: v.driver_name,
      capacity_details: v.capacity_details,
      created_at: v.created_at.toISOString(),
    }));
  }

  /**
   * Register a new vehicle
   */
  static async createVehicle(orgId: string, input: VehicleInput): Promise<Vehicle> {
    const created = await prisma.vehicles.create({
      data: {
        business_unit_id: orgId,
        registration_number: input.registration_number,
        driver_name: input.driver_name ?? null,
        capacity_details: input.capacity_details ?? null,
      },
    });

    return {
      id: created.id,
      organization_id: created.business_unit_id,
      registration_number: created.registration_number,
      driver_name: created.driver_name,
      capacity_details: created.capacity_details,
      created_at: created.created_at.toISOString(),
    };
  }

  /**
   * List brick delivery trips for an organization
   */
  static async listBrickDeliveries(orgId: string): Promise<BrickDelivery[]> {
    const list = await prisma.brick_deliveries.findMany({
      where: { business_unit_id: orgId },
      include: {
        batches: {
          select: {
            batch_number: true,
            brick_types: { select: { name: true } },
          },
        },
        vehicles: {
          select: {
            registration_number: true,
            driver_name: true,
          },
        },
        users: {
          select: { full_name: true },
        },
      },
      orderBy: [{ delivery_date: 'desc' }, { created_at: 'desc' }],
      take: 250,
    });

    return list.map(mapDelivery);
  }

  /**
   * Get single brick delivery trip by ID
   */
  static async getBrickDeliveryById(
    orgId: string,
    deliveryId: string
  ): Promise<BrickDelivery | null> {
    const item = await prisma.brick_deliveries.findFirst({
      where: { id: deliveryId, business_unit_id: orgId },
      include: {
        batches: {
          select: {
            batch_number: true,
            brick_types: { select: { name: true } },
          },
        },
        vehicles: {
          select: {
            registration_number: true,
            driver_name: true,
          },
        },
        users: {
          select: { full_name: true },
        },
      },
    });

    return item ? mapDelivery(item) : null;
  }

  /**
   * Create a new brick delivery trip and optionally auto-record advance payment
   */
  static async createBrickDelivery(
    orgId: string,
    userId: string,
    input: CreateBrickDeliveryInput
  ): Promise<BrickDelivery> {
    return await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const batch = await tx.batches.findFirst({
        where: { id: input.batch_id, business_unit_id: orgId },
      });
      if (!batch) {
        throw new Error('Selected Bhatti (production batch) was not found');
      }

      let vehicleId: string | null = null;
      let resolvedDriverName = input.driver_name?.trim() || null;

      if (input.transport_mode === 'OWN_TRACTOR' && input.vehicle_id) {
        const vehicle = await tx.vehicles.findFirst({
          where: { id: input.vehicle_id, business_unit_id: orgId, is_active: true },
        });
        if (!vehicle) {
          throw new Error('Selected fleet vehicle was not found');
        }
        vehicleId = vehicle.id;
        if (!resolvedDriverName && vehicle.driver_name) {
          resolvedDriverName = vehicle.driver_name;
        }
      }

      const driverRatePaise =
        input.transport_mode === 'OWN_TRACTOR'
          ? BigInt(Math.round((input.driver_rate || 0) * 100))
          : 0n;

      const rateUnit = input.rate_unit || 'PER_1000';
      const decidedRatePaise = BigInt(Math.round(input.decided_rate * 100));
      const decidedAmountPaise = calculateDecidedAmountPaise(
        input.total_bricks,
        input.decided_rate,
        rateUnit
      );
      const advanceAmountPaise = BigInt(Math.round((input.advance_amount || 0) * 100));

      if (advanceAmountPaise > decidedAmountPaise) {
        throw new Error('Advance payment cannot exceed total decided amount');
      }

      const deliveryNumber = `DEL-${Date.now()}`;
      let advancePaymentId: string | null = null;
      const paymentMode = advanceAmountPaise > 0n ? input.payment_mode || 'CASH' : null;

      if (advanceAmountPaise > 0n && paymentMode) {
        const method = await resolvePaymentMethod(tx, paymentMode);
        const payment = await tx.payments.create({
          data: {
            business_unit_id: orgId,
            payment_number: `PAY-${Date.now()}`,
            direction: 'INBOUND',
            party_type: 'CUSTOMER',
            party_id: null,
            payment_date: new Date(input.delivery_date),
            amount_paise: advanceAmountPaise,
            payment_method_id: method.id,
            reference_number: input.payment_reference?.trim() || null,
            notes: `Brick delivery advance — ${input.customer_name} (${deliveryNumber})`,
            created_by: userId,
          },
        });
        advancePaymentId = payment.id;
      }

      const created = await tx.brick_deliveries.create({
        data: {
          business_unit_id: orgId,
          delivery_number: deliveryNumber,
          delivery_date: new Date(input.delivery_date),
          batch_id: batch.id,
          transport_mode: input.transport_mode,
          vehicle_id: vehicleId,
          customer_vehicle_number:
            input.transport_mode === 'CUSTOMER_VEHICLE'
              ? input.customer_vehicle_number?.trim() || null
              : null,
          driver_name: resolvedDriverName,
          driver_rate_paise: driverRatePaise,
          customer_name: input.customer_name.trim(),
          customer_phone: input.customer_phone?.trim() || null,
          delivery_address: input.delivery_address.trim(),
          total_bricks: input.total_bricks,
          rate_unit: rateUnit,
          decided_rate_paise: decidedRatePaise,
          decided_amount_paise: decidedAmountPaise,
          advance_amount_paise: advanceAmountPaise,
          received_amount_paise: advanceAmountPaise,
          payment_mode: paymentMode,
          payment_reference: input.payment_reference?.trim() || null,
          advance_payment_id: advancePaymentId,
          status: input.status || 'DISPATCHED',
          notes: input.notes?.trim() || null,
          created_by: userId,
        },
        include: {
          batches: {
            select: {
              batch_number: true,
              brick_types: { select: { name: true } },
            },
          },
          vehicles: {
            select: {
              registration_number: true,
              driver_name: true,
            },
          },
          users: {
            select: { full_name: true },
          },
        },
      });

      return mapDelivery(created);
    });
  }

  /**
   * Record a subsequent payment received for an existing brick delivery
   */
  static async recordBrickDeliveryPayment(
    orgId: string,
    userId: string,
    deliveryId: string,
    input: RecordDeliveryPaymentInput
  ): Promise<BrickDelivery> {
    return await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const existing = await tx.brick_deliveries.findFirst({
        where: { id: deliveryId, business_unit_id: orgId },
      });
      if (!existing) {
        throw new Error('Brick delivery trip not found');
      }

      const addPaise = BigInt(Math.round(input.amount * 100));
      if (addPaise <= 0n) {
        throw new Error('Payment amount must be greater than 0');
      }

      const newReceived = existing.received_amount_paise + addPaise;
      if (newReceived > existing.decided_amount_paise) {
        throw new Error('Total received payment cannot exceed the decided amount');
      }

      const method = await resolvePaymentMethod(tx, input.payment_mode || 'CASH');
      await tx.payments.create({
        data: {
          business_unit_id: orgId,
          payment_number: `PAY-${Date.now()}`,
          direction: 'INBOUND',
          party_type: 'CUSTOMER',
          party_id: null,
          payment_date: new Date(input.payment_date),
          amount_paise: addPaise,
          payment_method_id: method.id,
          reference_number: input.reference_number?.trim() || null,
          notes:
            input.notes?.trim() ||
            `Brick delivery payment — ${existing.customer_name} (${existing.delivery_number})`,
          created_by: userId,
        },
      });

      const updated = await tx.brick_deliveries.update({
        where: { id: existing.id },
        data: {
          received_amount_paise: newReceived,
          updated_at: new Date(),
        },
        include: {
          batches: {
            select: {
              batch_number: true,
              brick_types: { select: { name: true } },
            },
          },
          vehicles: {
            select: {
              registration_number: true,
              driver_name: true,
            },
          },
          users: {
            select: { full_name: true },
          },
        },
      });

      return mapDelivery(updated);
    });
  }

  /**
   * Update status of a brick delivery trip
   */
  static async updateBrickDeliveryStatus(
    orgId: string,
    deliveryId: string,
    status: BrickDeliveryStatus
  ): Promise<BrickDelivery> {
    const existing = await prisma.brick_deliveries.findFirst({
      where: { id: deliveryId, business_unit_id: orgId },
    });
    if (!existing) {
      throw new Error('Brick delivery trip not found');
    }

    const updated = await prisma.brick_deliveries.update({
      where: { id: existing.id },
      data: {
        status,
        updated_at: new Date(),
      },
      include: {
        batches: {
          select: {
            batch_number: true,
            brick_types: { select: { name: true } },
          },
        },
        vehicles: {
          select: {
            registration_number: true,
            driver_name: true,
          },
        },
        users: {
          select: { full_name: true },
        },
      },
    });

    return mapDelivery(updated);
  }
}
