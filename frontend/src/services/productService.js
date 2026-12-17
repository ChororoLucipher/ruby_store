import { apiRequest } from './api.js';

export async function listProducts({ search, categoryId, archived } = {}) {
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (categoryId) params.set('categoryId', categoryId);
  if (archived) params.set('archived', archived);
  const query = params.toString();
  const data = await apiRequest(`/products${query ? `?${query}` : ''}`);
  return data.products;
}

export async function createProduct(payload) {
  const data = await apiRequest('/products', { method: 'POST', body: payload });
  return data.product;
}

export async function updateProduct(id, payload) {
  const data = await apiRequest(`/products/${id}`, { method: 'PUT', body: payload });
  return data.product;
}

export async function archiveProduct(id) {
  const data = await apiRequest(`/products/${id}/archive`, { method: 'POST' });
  return data.product;
}

export async function restoreProduct(id) {
  const data = await apiRequest(`/products/${id}/restore`, { method: 'POST' });
  return data.product;
}

export async function listCategories() {
  const data = await apiRequest('/categories');
  return data.categories;
}
