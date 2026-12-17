import { useCallback, useEffect, useState } from 'react';
import * as saleService from '../services/saleService.js';

// Today's sales and their totals; reload() refetches.
export default function useSales() {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);

  const reload = useCallback(() => setVersion((value) => value + 1), []);

  useEffect(() => {
    let cancelled = false;
    saleService
      .listSales()
      .then((result) => {
        if (cancelled) return;
        setData(result);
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
  }, [version]);

  return { data, status, error, reload };
}
