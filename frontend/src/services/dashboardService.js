import { apiRequest } from './api.js';

// Today's numbers, the revenue trend, stock alerts, top sellers, recent
// sales and busiest hours, in one request.
export function getDashboard() {
  return apiRequest('/dashboard');
}
