import { z } from 'zod';
import { isoDate } from './commonSchemas.js';

const MAX_CENTS = 2_000_000_000;

const lineSchema = z.object({
  variantId: z.uuid({ error: 'Invalid item' }),
  quantity: z
    .number({ error: 'Enter a quantity' })
    .int({ error: 'Use whole numbers' })
    .min(1, { error: 'Quantities must be at least 1' })
    .max(10_000, { error: 'That quantity is too high' }),
});

const optionalText = (max, label) =>
  z
    .string()
    .trim()
    .max(max, { error: `${label} must be at most ${max} characters` })
    .nullish();

export const createSaleSchema = z
  .object({
    items: z
      .array(lineSchema)
      .min(1, { error: 'Add at least one item' })
      .max(100, { error: 'At most 100 items per sale' }),
    paymentMethod: z.enum(['cash', 'bank_ewallet', 'credit'], { error: 'Choose a payment method' }),
    amountTenderedCents: z.number().int().min(0).max(MAX_CENTS).nullish(),
    paymentProvider: optionalText(40, 'The provider'),
    paymentReference: optionalText(80, 'The reference number'),
    customerId: z.uuid().nullish(),
    customerName: optionalText(80, 'The customer name'),
    customerPhone: optionalText(30, 'The phone number'),
    note: optionalText(200, 'The note'),
    expectedTotalCents: z.number().int().min(0).max(MAX_CENTS).nullish(),
  })
  .superRefine((sale, ctx) => {
    const issue = (path, message) => ctx.addIssue({ code: 'custom', path: [path], message });
    if (sale.paymentMethod === 'cash' && sale.amountTenderedCents == null) {
      issue('amountTenderedCents', 'Enter the amount received');
    }
    if (sale.paymentMethod === 'bank_ewallet') {
      if (!sale.paymentProvider) issue('paymentProvider', 'Choose GCash, Maya or a bank');
      if (!sale.paymentReference) issue('paymentReference', 'Enter the reference number');
    }
    if (sale.paymentMethod === 'credit' && !sale.customerId && !sale.customerName) {
      issue('customerName', 'Choose a customer');
    }
  });

export const saleIdParams = z.object({ id: z.uuid({ error: 'Invalid sale id' }) });

export const voidSaleSchema = z.object({
  reason: z
    .string({ error: 'Enter a reason' })
    .trim()
    .min(1, { error: 'Enter a reason' })
    .max(200, { error: 'Use at most 200 characters' }),
});

export const listSalesQuery = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { error: 'Use the format YYYY-MM-DD' })
    .optional(),
});

const periodFields = {
  from: isoDate,
  to: isoDate,
};

const checkPeriod = (period, ctx) => {
  if (period.from > period.to) {
    ctx.addIssue({ code: 'custom', path: ['from'], message: 'Start must be on or before the end' });
  }
};

export const salesReportQuery = z.object(periodFields).superRefine(checkPeriod);

export const salesHistoryQuery = z
  .object({
    ...periodFields,
    search: z.string().trim().max(80).optional(),
    method: z.enum(['cash', 'bank_ewallet', 'credit']).optional(),
    status: z.enum(['completed', 'voided', 'all']).default('completed'),
    offset: z.coerce.number().int().min(0).max(100_000).default(0),
  })
  .superRefine(checkPeriod);
