import { z } from 'zod';
import { calculateDecidedAmountPaise } from '../utils/brick-delivery-calculations';

export const createBrickDeliverySchema = z
  .object({
    delivery_date: z.string().min(1, 'Delivery date is required'),
    batch_id: z.string().uuid('Please select a Bhatti (production batch)'),
    transport_mode: z.enum(['OWN_TRACTOR', 'CUSTOMER_VEHICLE']),
    vehicle_id: z.string().optional().nullable(),
    customer_vehicle_number: z.string().max(50).optional().nullable(),
    driver_name: z.string().max(255).optional().nullable(),
    driver_rate: z.coerce
      .number()
      .min(0, 'Driver rate cannot be negative')
      .default(0),
    customer_name: z.string().trim().min(2, 'Customer name is required').max(255),
    customer_phone: z
      .string()
      .trim()
      .optional()
      .nullable()
      .refine(
        (val) => !val || /^[0-9+\-\s]{8,15}$/.test(val),
        'Enter a valid 10-digit phone number'
      ),
    delivery_address: z.string().trim().min(2, 'Delivery site / address is required'),
    total_bricks: z.coerce
      .number()
      .int('Total bricks must be a whole number')
      .positive('Total bricks must be greater than 0'),
    rate_unit: z.enum(['PER_1000', 'PER_BRICK']).default('PER_1000'),
    decided_rate: z.coerce.number().positive('Rate per 1,000 bricks must be greater than 0'),
    advance_amount: z.coerce.number().min(0, 'Advance payment cannot be negative').default(0),
    payment_mode: z.enum(['CASH', 'UPI', 'BANK', 'CHEQUE']).optional().nullable(),
    payment_reference: z.string().max(100).optional().nullable(),
    status: z.enum(['DISPATCHED', 'DELIVERED']).default('DISPATCHED'),
    notes: z.string().optional().nullable(),
  })
  .superRefine((data, ctx) => {
    const decidedPaise = calculateDecidedAmountPaise(
      data.total_bricks,
      data.decided_rate,
      data.rate_unit
    );
    const advancePaise = BigInt(Math.round((data.advance_amount || 0) * 100));

    if (decidedPaise > 0n && advancePaise > decidedPaise) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['advance_amount'],
        message: 'Advance payment cannot exceed the total decided amount',
      });
    }
  });

export const recordDeliveryPaymentSchema = z.object({
  amount: z.coerce.number().positive('Payment amount must be greater than 0'),
  payment_mode: z.enum(['CASH', 'UPI', 'BANK', 'CHEQUE']).default('CASH'),
  payment_date: z.string().min(1, 'Payment date is required'),
  reference_number: z.string().max(100).optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const updateDeliveryStatusSchema = z.object({
  status: z.enum(['DISPATCHED', 'DELIVERED', 'CANCELLED']),
});
