import { z } from 'zod';

export const createConsumptionSchema = z.object({
  material_lot_id: z.string().optional().nullable(),
  material_id: z.string().optional().nullable(),
  material_name: z.string().optional().nullable(),
  material_unit: z.string().optional().nullable(),
  unit_cost_rupees: z.coerce
    .number()
    .finite('Unit cost must be a valid number')
    .min(0, 'Unit cost cannot be negative')
    .optional()
    .nullable(),
  consumption_date: z
    .string()
    .min(1, 'Consumption date is required')
    .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid consumption date'),
  quantity: z.coerce
    .number()
    .finite('Quantity must be a valid number')
    .positive('Quantity must be greater than zero'),
  notes: z.string().optional().nullable(),
});

export type CreateConsumptionInput = z.infer<typeof createConsumptionSchema>;
