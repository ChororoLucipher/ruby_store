import * as saleModel from '../models/saleModel.js';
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

export async function createSale(input, userId) {
  const row = await saleModel.createSale({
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
  return toSaleDto(row);
}

export async function voidSale(id, reason, userId) {
  const row = await saleModel.voidSale({ p_sale_id: id, p_reason: reason, p_user_id: userId });
  return toSaleDto(row);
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

const HISTORY_PAGE_SIZE = 50;

// Sales from..to (store days, inclusive), newest first, one page at a time.
// The search is a sale number ("12" or "#12") or part of a customer's name.
export async function listSaleHistory({ from, to, search, method, status, offset = 0 }) {
  const filters = {
    fromIso: dayRange(from).from,
    toIso: dayRange(to).to,
    method,
    status: status === 'all' ? undefined : status,
    offset,
    limit: HISTORY_PAGE_SIZE,
  };
  if (search) {
    const numberMatch = search.match(/^#?\s*(\d{1,12})$/);
    if (numberMatch) {
      filters.number = Number(numberMatch[1]);
    } else {
      filters.customerName = search;
    }
  }
  const { rows, total } = await saleModel.listSaleHistory(filters);
  return {
    sales: rows.map(toSaleDto),
    total,
    hasMore: offset + rows.length < total,
  };
}

function toBestSellerDto(row) {
  return {
    variantId: row.variant_id,
    productName: row.product_name,
    variantName: row.variant_name,
    unit: row.unit,
    quantity: Number(row.quantity),
    revenueCents: Number(row.revenue_cents),
    profitCents: row.profit_cents == null ? null : Number(row.profit_cents),
    missingCost: row.missing_cost,
  };
}

export function toReportDto(report) {
  const { summary } = report;
  return {
    summary: {
      saleCount: Number(summary.sale_count),
      voidedCount: Number(summary.voided_count),
      revenueCents: Number(summary.revenue_cents),
      itemsSold: Number(summary.items_sold),
      profitCents: Number(summary.profit_cents),
      missingCostItems: Number(summary.missing_cost_items),
    },
    byDay: report.by_day.map((day) => ({
      day: day.day,
      saleCount: Number(day.sale_count),
      revenueCents: Number(day.revenue_cents),
      profitCents: Number(day.profit_cents),
    })),
    byMethod: report.by_method.map((method) => ({
      method: method.method,
      saleCount: Number(method.sale_count),
      revenueCents: Number(method.revenue_cents),
    })),
    bestByQuantity: report.best_by_quantity.map(toBestSellerDto),
    bestByRevenue: report.best_by_revenue.map(toBestSellerDto),
  };
}

export async function salesReport(from, to) {
  return { from, to, ...toReportDto(await saleModel.salesReport(from, to)) };
}
