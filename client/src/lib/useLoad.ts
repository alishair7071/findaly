import { useEffect, useState } from 'react';
import { api, messageOf } from './api';

/** Loads data from the API when the page opens. */
export function useLoad<T>(path: string, enabled: boolean) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    api<T>(path)
      .then((value) => !stopped && setData(value))
      .catch((problem: unknown) => !stopped && setError(messageOf(problem)));
    return () => {
      stopped = true;
    };
  }, [path, enabled]);
  return { data, error };
}
