import * as inventoryModel from '../models/inventoryModel.js';
import AppError from '../utils/AppError.js';
import { addDays, storeToday } from '../utils/storeDate.js';
import { variantStatus } from './productService.js';

const DEFAULT_DELIVERY_DAYS = 30;

export function toItemDto(row) {
  const costCents = row.cost_cents;
  return {
    variantId: row.variant_id,
    productId: row.product_id,
    productName: row.product_name,
    variantName: row.variant_name,
    name: row.variant_name ? `${row.product_name} ${row.variant_name}` : row.product_name,
    unit: row.unit,
    category: row.category_id ? { id: row.category_id, name: row.category_name } : null,
    stockQuantity: row.stock_quantity,
    lowStockThreshold: row.low_stock_threshold,
    costCents,
    priceCents: row.price_cents,
    valueCents: costCents === null ? null : costCents * row.stock_quantity,
    stockStatus: variantStatus(row),
    lastStockIn: row.last_stock_in_on
      ? { date: row.last_stock_in_on, supplierName: row.last_supplier_name }
      : null,
  };
}

// Store-wide totals, before any search or filter.
export function summarizeItems(items) {
  return {
    itemCount: items.length,
    valueCents: items.reduce((sum, item) => sum + (item.valueCents ?? 0), 0),
    missingCostCount: items.filter((item) => item.costCents === null && item.stockQuantity > 0)
      .length,
    lowCount: items.filter((item) => item.stockStatus === 'low').length,
    outCount: items.filter((item) => item.stockStatus === 'out').length,
  };
}

export async function listInventory({ search, categoryId, status } = {}) {
  const all = (await inventoryModel.listInventoryItems()).map(toItemDto);
  const needle = search?.toLowerCase();
  const items = all.filter(
    (item) =>
      (!needle || item.name.toLowerCase().includes(needle)) &&
      (!categoryId || item.category?.id === categoryId) &&
      (!status || item.stockStatus === status),
  );
  return { items, summary: summarizeItems(all) };
}

export function toMovementDto(row) {
  return {
    id: row.id,
    variantId: row.variant_id,
    name: row.variant_name ? `${row.product_name} ${row.variant_name}` : row.product_name,
    unit: row.unit,
    type: row.movement_type,
    quantity: row.quantity,
    stockAfter: Number(row.stock_after),
    unitCostCents: row.unit_cost_cents,
    note: row.note,
    createdAt: row.created_at,
    saleNumber: row.sale_number,
    supplierName: row.supplier_name,
  };
}

export async function listMovements({ variantId, type, limit }) {
  const rows = await inventoryModel.listMovements({ variantId, type, limit });
  return rows.map(toMovementDto);
}

export function toDeliveryDto(row) {
  const items = (row.items ?? []).map((item) => ({
    id: item.id,
    variantId: item.variant_id,
    name: item.variant_name ? `${item.product_name} ${item.variant_name}` : item.product_name,
    unit: item.unit,
    quantity: item.quantity,
    unitCostCents: item.unit_cost_cents,
    lineTotalCents: Number(item.line_total_cents),
  }));
  return {
    id: row.id,
    receivedOn: row.received_on,
    reference: row.reference,
    note: row.note,
    totalCents: Number(row.total_cents),
    createdAt: row.created_at,
    supplier: row.supplier ? { id: row.supplier.id, name: row.supplier.name } : null,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    items,
  };
}

export async function listDeliveries({ supplierId, from, to } = {}) {
  const end = to ?? storeToday();
  const start = from ?? addDays(end, -(DEFAULT_DELIVERY_DAYS - 1));
  if (start > end)
    throw new AppError('The start date is after the end date.', 400, 'VALIDATION_ERROR');
  const rows = await inventoryModel.listDeliveries({ supplierId, from: start, to: end });
  return { from: start, to: end, deliveries: rows.map(toDeliveryDto) };
}

export async function createDelivery(input, userId) {
  if (input.receivedOn > storeToday()) {
    throw new AppError("The date received can't be in the future.", 400, 'VALIDATION_ERROR');
  }
  const id = await inventoryModel.createDelivery({
    p_supplier_id: input.supplierId ?? null,
    p_supplier_name: input.supplierId ? null : (input.supplierName ?? null),
    p_received_on: input.receivedOn,
    p_reference: input.reference ?? null,
    p_note: input.note ?? null,
    p_items: input.items.map((item) => ({
      variant_id: item.variantId,
      quantity: item.quantity,
      unit_cost_cents: item.unitCostCents,
    })),
    p_user_id: userId,
  });
  const row = await inventoryModel.getDelivery(id);
  if (!row) throw new AppError('Delivery not found.', 404, 'NOT_FOUND');
  return toDeliveryDto(row);
}

export async function listSuppliers() {
  return inventoryModel.listSuppliers();
}
