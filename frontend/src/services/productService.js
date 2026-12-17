import { apiRequest } from './api.js';

// Active products, or every product with { archived: 'include' }.
export async function listProducts({ archived } = {}) {
  const data = await apiRequest(`/products${archived ? `?archived=${archived}` : ''}`);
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
