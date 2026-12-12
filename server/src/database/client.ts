import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';

const options = { auth: { persistSession: false, autoRefreshToken: false } };

/** Full access, server only. Null when the project runs without a database. */
export const admin: SupabaseClient | null =
  env.supabaseUrl && env.supabaseSecretKey ? createClient(env.supabaseUrl, env.supabaseSecretKey, options) : null;

export const loginEnabled = admin !== null && env.supabasePublishableKey !== '';

export function db(): SupabaseClient {
  if (!admin) throw new Error('Login is not set up on this server.');
  return admin;
}

/** Throws on a database error, so a failed save is never silent. */
export function check<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}
