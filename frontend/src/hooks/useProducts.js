import { useCallback, useEffect, useState } from 'react';
import * as productService from '../services/productService.js';

// Loads products for the given filters and categories; reload() refetches both.
export default function useProducts({ search, categoryId, showArchived }) {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);

  // After an error, show the loading state again while retrying.
  const reload = useCallback(() => {
    setStatus((current) => (current === 'error' ? 'loading' : current));
    setVersion((value) => value + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      productService.listProducts({
        search,
        categoryId,
        archived: showArchived ? 'include' : 'exclude',
      }),
      productService.listCategories(),
    ])
      .then(([productList, categoryList]) => {
        if (cancelled) return;
        setProducts(productList);
        setCategories(categoryList);
        setError(null);
        setStatus('ready');
      })
      .catch((loadError) => {
        if (cancelled) return;
        setError(loadError);
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [search, categoryId, showArchived, version]);

  return { products, categories, status, error, reload };
}
