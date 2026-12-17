import { z } from 'zod';

const MAX_PRICE_CENTS = 100_000_000; // ₱1,000,000
const MAX_QUANTITY = 1_000_000;

const cents = z
  .number({ error: 'Enter a price' })
  .int({ error: 'Prices are whole centavos' })
  .min(0, { error: "Prices can't be negative" })
  .max(MAX_PRICE_CENTS, { error: 'That price is too high' });

const quantity = z
  .number()
  .int({ error: 'Use whole numbers' })
  .min(0, { error: "Can't be negative" })
  .max(MAX_QUANTITY, { error: 'That number is too high' });

const variantSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().max(60, { error: 'Size names are at most 60 characters' }).nullish(),
  priceCents: cents,
  costCents: cents.nullish(),
  openingStock: quantity.default(0),
  lowStockThreshold: quantity.default(0),
});

export const productInputSchema = z
  .object({
    name: z
      .string({ error: 'Enter a product name' })
      .trim()
      .min(1, { error: 'Enter a product name' })
      .max(120, { error: 'Product names are at most 120 characters' }),
    unit: z
      .string({ error: 'Enter a unit' })
      .trim()
      .min(1, { error: 'Enter a unit' })
      .max(30, { error: 'Units are at most 30 characters' }),
    categoryId: z.uuid().nullish(),
    categoryName: z
      .string()
      .trim()
      .max(60, { error: 'Category names are at most 60 characters' })
      .nullish(),
    hasVariants: z.boolean(),
    variants: z
      .array(variantSchema)
      .min(1, { error: 'Add a price' })
      .max(50, { error: 'At most 50 sizes' }),
  })
  .superRefine((input, ctx) => {
    if (!input.hasVariants) {
      if (input.variants.length !== 1) {
        ctx.addIssue({
          code: 'custom',
          path: ['variants'],
          message: 'A product without sizes has one price',
        });
      }
      return;
    }
    const seen = new Set();
    input.variants.forEach((variant, index) => {
      const name = variant.name?.trim().toLowerCase();
      if (!name) {
        ctx.addIssue({
          code: 'custom',
          path: ['variants', index, 'name'],
          message: 'Every size needs a name',
        });
      } else if (seen.has(name)) {
        ctx.addIssue({
          code: 'custom',
          path: ['variants', index, 'name'],
          message: 'Each size needs a different name',
        });
      }
      seen.add(name);
    });
  });

export const productIdParams = z.object({ id: z.uuid({ error: 'Invalid product id' }) });

export const listProductsQuery = z.object({
  search: z.string().trim().max(100).optional(),
  categoryId: z.uuid().optional(),
  archived: z.enum(['exclude', 'include', 'only']).default('exclude'),
});
