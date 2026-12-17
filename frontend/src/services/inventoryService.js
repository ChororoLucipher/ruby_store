import { apiRequest } from './api.js';

function withQuery(path, params) {
  const query = new URLSearchParams(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== '',
    ),
  ).toString();
  return query ? `${path}?${query}` : path;
}

// Returns { items, summary }.
export function getInventory({ search, categoryId, status } = {}) {
  return apiRequest(withQuery('/inventory', { search, categoryId, status }));
}

export async function listMovements({ variantId, type } = {}) {
  const data = await apiRequest(withQuery('/inventory/movements', { variantId, type }));
  return data.movements;
}

// Returns { from, to, deliveries }. Without dates: the last 30 days.
export function listDeliveries({ supplierId, from, to } = {}) {
  return apiRequest(withQuery('/deliveries', { supplierId, from, to }));
}

export async function createDelivery(payload) {
  const data = await apiRequest('/deliveries', { method: 'POST', body: payload });
  return data.delivery;
}

export async function listSuppliers() {
  const data = await apiRequest('/suppliers');
  return data.suppliers;
}
