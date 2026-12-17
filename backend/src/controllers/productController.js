import * as productService from '../services/productService.js';

export async function list(req, res) {
  const products = await productService.listProducts(req.validated.query);
  res.json({ data: { products } });
}

export async function get(req, res) {
  const product = await productService.getProduct(req.validated.params.id);
  res.json({ data: { product } });
}

export async function create(req, res) {
  const product = await productService.createProduct(req.body, req.user.id);
  res.status(201).json({ data: { product } });
}

export async function update(req, res) {
  const product = await productService.updateProduct(
    req.validated.params.id,
    req.body,
    req.user.id,
  );
  res.json({ data: { product } });
}

export async function archive(req, res) {
  const product = await productService.setArchived(req.validated.params.id, true);
  res.json({ data: { product } });
}

export async function restore(req, res) {
  const product = await productService.setArchived(req.validated.params.id, false);
  res.json({ data: { product } });
}

export async function listCategories(req, res) {
  const categories = await productService.listCategories();
  res.json({ data: { categories } });
}
