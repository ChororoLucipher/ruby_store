import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

// Results kept per cache key while the app is open, so going back to a screen
// shows its last data at once while a fresh copy loads. Cleared on logout.
const cache = new Map();

export function clearLoaderCache() {
  cache.clear();
}

// How many loaders are fetching a fresh copy of data already on screen; the
// refresh bar at the top of the page shows while this is above zero.
let refreshCount = 0;
const listeners = new Set();

function changeRefreshCount(delta) {
  refreshCount += delta;
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// True while any screen is refreshing data it already shows.
export function useAnyRefreshing() {
  return useSyncExternalStore(subscribe, () => refreshCount > 0);
}

// Runs load() whenever it changes (wrap it in useCallback), refreshKey
// changes, or reload() is called.
// - With a cacheKey: shows the data last loaded for that key right away (or
//   "loading" if there is none) and refreshes it in the background.
// - Without one: keeps the last data on screen while a new request runs.
// refreshing is true while a request runs with data already on screen.
export default function useLoader(load, refreshKey = 0, cacheKey = null) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState(() => ({
    request: null, // which request the result answers
    key: cacheKey,
    data: cacheKey ? (cache.get(cacheKey) ?? null) : null,
    error: null,
  }));

  const reload = useCallback(() => {
    setResult((current) => ({ ...current, error: null }));
    setVersion((value) => value + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const request = { load, version, refreshKey, cacheKey };
    load()
      .then((data) => {
        if (cancelled) return;
        if (cacheKey) cache.set(cacheKey, data);
        setResult({ request, key: cacheKey, data, error: null });
      })
      .catch((error) => {
        if (cancelled) return;
        setResult((current) => ({
          request,
          key: cacheKey,
          data: cacheKey ? (cache.get(cacheKey) ?? null) : current.data,
          error,
        }));
      });
    return () => {
      cancelled = true;
    };
  }, [load, version, refreshKey, cacheKey]);

  // The key changed and its request is still running: show what the cache has.
  const switched = cacheKey !== null && result.key !== cacheKey;
  const data = switched ? (cache.get(cacheKey) ?? null) : result.data;
  const error = switched ? null : result.error;
  const status = error ? 'error' : data === null ? 'loading' : 'ready';

  const answered =
    result.request?.load === load &&
    result.request.version === version &&
    result.request.refreshKey === refreshKey &&
    result.request.cacheKey === cacheKey;
  const refreshing = status === 'ready' && !answered;

  useEffect(() => {
    if (!refreshing) return undefined;
    changeRefreshCount(1);
    return () => changeRefreshCount(-1);
  }, [refreshing]);

  return { data, status, error, reload, refreshing };
}
