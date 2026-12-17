import { useCallback } from 'react';
import * as productService from '../services/productService.js';
import useLoader from './useLoader.js';

// Every product (archived included) is loaded once and filtered on screen.
const loadProducts = () => productService.listProducts({ archived: 'include' });

// All products and categories. reload() refetches both.
export default function useProducts() {
  const products = useLoader(loadProducts, 0, 'products');
  const categories = useLoader(productService.listCategories, 0, 'categories');
  const reloadProducts = products.reload;
  const reloadCategories = categories.reload;

  const reload = useCallback(() => {
    reloadProducts();
    reloadCategories();
  }, [reloadProducts, reloadCategories]);

  return {
    products: products.data ?? [],
    categories: categories.data ?? [],
    status: products.status,
    error: products.error,
    reload,
  };
}
