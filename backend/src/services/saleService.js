import * as saleModel from '../models/saleModel.js';
import AppError from '../utils/AppError.js';
import { dayRange, storeToday } from '../utils/storeDate.js';

export { dayRange, storeToday };

export function toSaleDto(row) {
  return {
    id: row.id,
    number: row.number,
    status: row.status,
    paymentMethod: row.payment_method,
    paymentProvider: row.payment_provider,
    paymentReference: row.payment_reference,
    totalCents: row.total_cents,
    amountTenderedCents: row.amount_tendered_cents,
    changeCents: row.change_cents,
    note: row.note,
    createdAt: row.created_at,
    voidedAt: row.voided_at,
    voidReason: row.void_reason,
    customer: row.customer ? { id: row.customer.id, name: row.customer.name } : null,
    itemCount: (row.items ?? []).reduce((sum, item) => sum + item.quantity, 0),
    items: (row.items ?? []).map((item) => ({
      id: item.id,
      productName: item.product_name,
      variantName: item.variant_name,
      unit: item.unit,
      quantity: item.quantity,
      unitPriceCents: item.unit_price_cents,
      lineTotalCents: item.line_total_cents,
    })),
  };
}

// Totals for the sales list. Voided sales are not counted.
export function summarize(sales) {
  const summary = {
    count: 0,
    totalCents: 0,
    byMethod: { cash: 0, bank_ewallet: 0, credit: 0 },
    voidedCount: 0,
  };
  for (const sale of sales) {
    if (sale.status === 'voided') {
      summary.voidedCount += 1;
      continue;
    }
    summary.count += 1;
    summary.totalCents += sale.totalCents;
    summary.byMethod[sale.paymentMethod] += sale.totalCents;
  }
  return summary;
}

export async function listSales(date = storeToday()) {
  const { from, to } = dayRange(date);
  const sales = (await saleModel.listSales(from, to)).map(toSaleDto);
  return { date, sales, summary: summarize(sales) };
}

export async function getSale(id) {
  const row = await saleModel.getSale(id);
  if (!row) throw new AppError('Sale not found.', 404, 'NOT_FOUND');
  return toSaleDto(row);
}

export async function createSale(input, userId) {
  const id = await saleModel.createSale({
    p_items: input.items.map((item) => ({ variant_id: item.variantId, quantity: item.quantity })),
    p_payment_method: input.paymentMethod,
    p_payment_provider: input.paymentProvider ?? null,
    p_payment_reference: input.paymentReference ?? null,
    p_amount_tendered_cents: input.amountTenderedCents ?? null,
    p_customer_id: input.customerId ?? null,
    p_customer_name: input.customerId ? null : (input.customerName ?? null),
    p_customer_phone: input.customerPhone ?? null,
    p_note: input.note ?? null,
    p_expected_total_cents: input.expectedTotalCents ?? null,
    p_user_id: userId,
  });
  return getSale(id);
}

export async function voidSale(id, reason, userId) {
  await saleModel.voidSale({ p_sale_id: id, p_reason: reason, p_user_id: userId });
  return getSale(id);
}

export async function listCustomers() {
  const rows = await saleModel.listCustomers();
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    phone: row.phone,
    balanceCents: Number(row.balance_cents),
  }));
}
