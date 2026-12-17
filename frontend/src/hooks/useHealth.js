import { useEffect, useState } from 'react';
import { getHealth } from '../services/healthService.js';

export default function useHealth() {
  const [state, setState] = useState({ data: null, error: null, loading: true });

  useEffect(() => {
    let cancelled = false;
    getHealth()
      .then((data) => !cancelled && setState({ data, error: null, loading: false }))
      .catch((error) => !cancelled && setState({ data: null, error, loading: false }));
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
