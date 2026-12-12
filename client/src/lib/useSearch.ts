import { useCallback, useEffect, useState } from 'react';
import type { Run } from '../types';
import { api, messageOf } from './api';

/** Loads a search and keeps asking for progress while it runs. */
export function useSearch(id: string | null, founderId: string | undefined) {
  const [run, setRun] = useState<Run | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    let stopped = false;
    let failures = 0;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      try {
        const next = await api<Run>(`/searches/${id}`);
        if (stopped) return;
        failures = 0;
        setRun(next);
        setError('');
        if (next.status === 'running') timer = setTimeout(load, 1500);
      } catch (problem) {
        if (stopped) return;
        // A short network problem should not end a search that is still running.
        if (++failures < 4) timer = setTimeout(load, 2000);
        else {
          setRun(null);
          setError(messageOf(problem));
        }
      }
    };
    void load();
    return () => {
      stopped = true;
      clearTimeout(timer);
      setError('');
    };
  }, [id, founderId]);

  /** Sends a change to the server and shows the new state of the search. */
  const change = useCallback(
    async (path: string, method: string, body?: unknown) => {
      try {
        setRun(await api<Run>(`/searches/${id}${path}`, method, body));
        setError('');
      } catch (problem) {
        setError(messageOf(problem));
      }
    },
    [id],
  );

  return { run: run?.id === id ? run : null, setRun, error, change };
}
