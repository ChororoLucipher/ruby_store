import { apiRequest } from './api.js';

export async function createSale(payload) {
  const data = await apiRequest('/sales', { method: 'POST', body: payload });
  return data.sale;
}

export async function voidSale(id, reason) {
  const data = await apiRequest(`/sales/${id}/void`, { method: 'POST', body: { reason } });
  return data.sale;
}

// Returns { date, sales, summary } for one day (default: today in the store's timezone).
export function listSales(date) {
  return apiRequest(`/sales${date ? `?date=${date}` : ''}`);
}

export async function listCustomers() {
  const data = await apiRequest('/customers');
  return data.customers;
}
