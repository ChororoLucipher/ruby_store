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

// Totals, sales per day, payment methods and best sellers for from..to.
export function getSalesReport(from, to) {
  return apiRequest(`/sales/report?${new URLSearchParams({ from, to })}`);
}

// One page (50) of sales: { sales, total, hasMore }. Empty filters are left out.
export function getSalesHistory({ from, to, search, method, status, offset = 0 }) {
  const query = Object.fromEntries(
    Object.entries({ from, to, search, method, status, offset }).filter(
      ([, value]) => value !== '' && value !== undefined && value !== null,
    ),
  );
  return apiRequest(`/sales/history?${new URLSearchParams(query)}`);
}
