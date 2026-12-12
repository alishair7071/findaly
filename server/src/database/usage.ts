import { admin, check, db } from './client.js';

const startOfDay = () => `${new Date().toISOString().slice(0, 10)}T00:00:00Z`;

export async function founderSearchesToday(founderId: string): Promise<number> {
  const { count, error } = await db()
    .from('searches')
    .select('id', { count: 'exact', head: true })
    .eq('founder_id', founderId)
    .gte('created_at', startOfDay());
  if (error) throw new Error(error.message);
  return count ?? 0;
}

/** Used when there is no database. */
const memory = { day: '', searches: 0 };

export async function totalSearchesToday(): Promise<number> {
  const day = new Date().toISOString().slice(0, 10);
  if (!admin) return memory.day === day ? memory.searches : 0;
  const row = check(await admin.from('daily_usage').select('searches').eq('day', day).maybeSingle());
  return row?.searches ?? 0;
}

export async function countSearch(): Promise<void> {
  if (admin) {
    check(await admin.rpc('add_usage', { p_searches: 1, p_credits: 0 }));
    return;
  }
  const day = new Date().toISOString().slice(0, 10);
  if (memory.day !== day) Object.assign(memory, { day, searches: 0 });
  memory.searches += 1;
}

export async function addCredits(credits: number): Promise<void> {
  if (admin && credits > 0) check(await admin.rpc('add_usage', { p_searches: 0, p_credits: credits }));
}
