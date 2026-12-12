import { admin, check, db } from './client.js';

/** Returns the founder's id when the login token is valid. */
export async function founderFromToken(token: string): Promise<string | null> {
  if (!admin) return null;
  const { data, error } = await admin.auth.getClaims(token);
  if (error || !data || data.claims.role !== 'authenticated') return null;
  return data.claims.sub;
}

const PROFILE = 'id, email, name, company, role, website';

export async function getProfile(founderId: string) {
  return check(await db().from('founders').select(PROFILE).eq('id', founderId).maybeSingle());
}

export interface ProfileChanges {
  name: string;
  company: string;
  role: string;
  website: string;
}

export async function updateProfile(founderId: string, profile: ProfileChanges) {
  const changes = { ...profile, updated_at: new Date().toISOString() };
  return check(await db().from('founders').update(changes).eq('id', founderId).select(PROFILE).maybeSingle());
}
