import type { User } from '@supabase/supabase-js';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Run, SearchSummary, Start } from '../types';
import { api, ApiError, messageOf } from './api';
import { forgetSearch, guestSearches, rememberSearch } from './guestSearches';

/** The founder's searches, newest first. It keeps asking for progress while one is running. */
export function useSearches(user: User | null | undefined) {
  const [searches, setSearches] = useState<SearchSummary[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const lastLoad = useRef(0);
  const founderId = user === undefined ? undefined : (user?.id ?? null);

  const load = useCallback(async () => {
    // Login is still being checked.
    if (founderId === undefined) return;
    const thisLoad = ++lastLoad.current;
    try {
      const saved = founderId ? await api<SearchSummary[]>('/searches') : [];
      const guestIds = guestSearches().filter((id) => !saved.some((search) => search.id === id));
      const guest = (await Promise.all(guestIds.map(loadGuestSearch))).filter((search) => search !== null);
      // An older answer must not replace a newer one.
      if (thisLoad !== lastLoad.current) return;
      setSearches([...guest, ...saved].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)));
      setLoadError('');
    } catch (problem) {
      if (thisLoad === lastLoad.current) setLoadError(messageOf(problem));
    }
  }, [founderId]);

  useEffect(() => void load(), [load]);

  const isRunning = searches?.some((search) => search.status === 'running') ?? false;
  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(load, 2000);
    return () => clearInterval(timer);
  }, [isRunning, load]);

  const start = async (from: Start) => {
    const { id } = await api<{ id: string }>('/searches', 'POST', from);
    if (!founderId) rememberSearch(id);
    setActionError('');
    await load();
  };

  const attempt = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setActionError('');
    try {
      await action();
      await load();
    } catch (problem) {
      setActionError(messageOf(problem));
    } finally {
      setBusy(false);
    }
  };

  return {
    searches,
    error: actionError || loadError,
    busy,
    /** Throws when the search cannot start, so the form can show why. */
    start,
    again: (from: Start) => void attempt(() => start(from)),
    stop: (id: string) => void attempt(() => api(`/searches/${id}/stop`, 'POST')),
    remove: (search: SearchSummary) =>
      void attempt(async () => {
        if (search.guest) forgetSearch(search.id);
        else await api(`/searches/${search.id}`, 'DELETE');
      }),
  };
}

async function loadGuestSearch(id: string): Promise<SearchSummary | null> {
  try {
    return summaryOf(await api<Run>(`/searches/${id}`));
  } catch (problem) {
    if (!(problem instanceof ApiError && problem.status === 404)) throw problem;
    // Guest searches are kept for a short time only.
    forgetSearch(id);
    return null;
  }
}

export function summaryOf(run: Run): SearchSummary {
  const kept = run.customers.filter((customer) => customer.status === 'kept');
  const written = (status: string) => kept.filter((customer) => customer.message?.status === status).length;
  return {
    id: run.id,
    status: run.status,
    steps: run.steps,
    createdAt: run.createdAt,
    name: run.product?.name ?? null,
    website: run.website,
    details: run.details ?? null,
    error: run.error,
    guest: !run.saved,
    customers: kept.length,
    drafts: written('draft'),
    sent: written('sent'),
    replied: written('replied'),
  };
}
