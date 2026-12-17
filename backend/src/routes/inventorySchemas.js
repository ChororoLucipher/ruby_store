import { z } from 'zod';
import { isoDate } from './commonSchemas.js';

const optionalText = (max, label) =>
  z
    .string()
    .trim()
    .max(max, { error: `${label} must be at most ${max} characters` })
    .nullish();

export const MOVEMENT_TYPES = ['opening', 'stock_in', 'sale', 'sale_void', 'adjustment'];

export const inventoryQuery = z.object({
  search: z.string().trim().max(100).optional(),
  categoryId: z.uuid({ error: 'Invalid category' }).optional(),
  status: z.enum(['ok', 'low', 'out']).optional(),
});

export const movementsQuery = z.object({
  variantId: z.uuid({ error: 'Invalid item' }).optional(),
  type: z.enum(MOVEMENT_TYPES).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(200),
});

export const deliveriesQuery = z.object({
  supplierId: z.uuid({ error: 'Invalid supplier' }).optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
});

const deliveryLine = z.object({
  variantId: z.uuid({ error: 'Invalid item' }),
  quantity: z
    .number({ error: 'Enter a quantity' })
    .int({ error: 'Use whole numbers' })
    .min(1, { error: 'Quantities must be at least 1' })
    .max(100_000, { error: 'That quantity is too high' }),
  unitCostCents: z
    .number({ error: 'Enter a unit cost' })
    .int()
    .min(0, { error: "Cost can't be negative" })
    .max(100_000_000, { error: 'That cost is too high' }),
});

export const createDeliverySchema = z
  .object({
    supplierId: z.uuid().nullish(),
    supplierName: optionalText(80, 'The supplier name'),
    receivedOn: isoDate,
    reference: optionalText(80, 'The reference'),
    note: optionalText(200, 'The note'),
    items: z
      .array(deliveryLine)
      .min(1, { error: 'Add at least one item' })
      .max(200, { error: 'At most 200 items per delivery' }),
  })
  .superRefine((delivery, ctx) => {
    if (!delivery.supplierId && !delivery.supplierName) {
      ctx.addIssue({
        code: 'custom',
        path: ['supplierName'],
        message: 'Choose or type a supplier',
      });
    }
    const ids = delivery.items.map((item) => item.variantId);
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: 'custom', path: ['items'], message: 'Each item can appear only once' });
    }
  });
