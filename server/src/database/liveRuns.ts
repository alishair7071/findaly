import type { Run } from '../types.js';
import { admin, check } from './client.js';

/**
 * Searches that are running, and guest searches for one day. They are in the database, because on Vercel every
 * request may reach another server. Without a database they stay in memory.
 */
const memory = new Map<string, { run: Run; guest: string | null }>();

const KEEP_FOR = 24 * 60 * 60_000;

/** A server may work for 5 minutes at most. After that, a search that still says "running" was cut off. */
export const STUCK_AFTER = 6 * 60_000;
export const INTERRUPTED = 'This search was interrupted. Please start it again.';

export const isStuck = (status: string, createdAt: string) =>
  status === 'running' && Date.now() - Date.parse(createdAt) > STUCK_AFTER;

function checked(run: Run): Run {
  return isStuck(run.status, run.createdAt) ? { ...run, status: 'failed', error: INTERRUPTED } : run;
}

export async function addLiveRun(run: Run, guest: string | null): Promise<void> {
  const oldest = new Date(Date.now() - KEEP_FOR).toISOString();
  if (!admin) {
    for (const [id, old] of memory) if (old.run.createdAt < oldest) memory.delete(id);
    memory.set(run.id, { run, guest });
    return;
  }
  check(await admin.from('live_runs').delete().lt('created_at', oldest));
  const { id, founderId, status, createdAt } = run;
  check(
    await admin.from('live_runs').insert({ id, founder_id: founderId, guest, status, run, created_at: createdAt }),
  );
}

export async function getLiveRun(id: string): Promise<Run | null> {
  if (!admin) return memory.get(id)?.run ?? null;
  const row = check(await admin.from('live_runs').select('run').eq('id', id).maybeSingle());
  return row ? checked(row.run as Run) : null;
}

/** The founder's searches that are running now or could not be saved. */
export async function liveRunsOf(founderId: string): Promise<Run[]> {
  if (!admin) return [];
  const rows = check(await admin.from('live_runs').select('run').eq('founder_id', founderId));
  return (rows ?? []).map((row) => checked(row.run as Run));
}

/** What a guest has started since the day began. */
export async function guestRunsToday(guest: string): Promise<Pick<Run, 'status' | 'error'>[]> {
  const today = new Date().toISOString().slice(0, 10);
  if (!admin) {
    return [...memory.values()].filter((one) => one.guest === guest && one.run.createdAt >= today).map(({ run }) => run);
  }
  const rows = check(
    await admin
      .from('live_runs')
      .select('status, error:run->>error, created_at')
      .eq('guest', guest)
      .gte('created_at', `${today}T00:00:00Z`),
  );
  return (rows ?? []).map(({ status, error, created_at }) =>
    isStuck(status, created_at) ? { status: 'failed', error: INTERRUPTED } : { status, error },
  );
}

/** Writes of one run wait for each other, so an older state never replaces a newer one. */
const writes = new WeakMap<Run, Promise<boolean>>();

/** Saves the progress or the end of a running search. False when the search was stopped in the meantime. */
export function saveWhileRunning(run: Run): Promise<boolean> {
  if (!admin) return Promise.resolve(memory.get(run.id)?.run.status === 'running');
  const database = admin;
  const write = async () => {
    const rows = check(
      await database
        .from('live_runs')
        .update({ status: run.status, run })
        .eq('id', run.id)
        .eq('status', 'running')
        .select('id'),
    );
    return (rows ?? []).length > 0;
  };
  const next = (writes.get(run) ?? Promise.resolve(true)).then(write, write);
  writes.set(run, next);
  return next;
}

/** Only a running search can be stopped. One that has just finished keeps its result. */
export const stopLiveRun = saveWhileRunning;

/** Saves what a guest changed in a finished search. */
export async function saveGuestChange(run: Run): Promise<void> {
  if (admin) check(await admin.from('live_runs').update({ run }).eq('id', run.id));
}

export async function removeLiveRun(id: string): Promise<void> {
  memory.delete(id);
  if (admin) check(await admin.from('live_runs').delete().eq('id', id));
}
