import { useCallback, useEffect, useState } from 'react';

// Runs load() whenever it changes (wrap it in useCallback), refreshKey
// changes, or reload() is called. Keeps the last data on screen while a new
// request is running.
export default function useLoader(load, refreshKey = 0) {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);

  const reload = useCallback(() => {
    setStatus((current) => (current === 'error' ? 'loading' : current));
    setVersion((value) => value + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    load()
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
  }, [load, version, refreshKey]);

  return { data, status, error, reload };
}
