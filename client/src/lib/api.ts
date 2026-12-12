import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/** Null when the server runs without login. Set once, before the page is drawn. */
export let supabase: SupabaseClient | null = null;

export let googleLogin: Promise<boolean> = Promise.resolve(false);

export async function connect(): Promise<void> {
  const { login } = await api<{ login: { url: string; key: string } | null }>('/config');
  if (!login) return;
  supabase = createClient(login.url, login.key);
  // The Google button appears only when Google login is switched on in Supabase.
  googleLogin = fetch(`${login.url}/auth/v1/settings`, { headers: { apikey: login.key } })
    .then((response) => response.json())
    .then((settings) => settings.external?.google === true)
    .catch(() => false);
}

/** Online the API has its own address. Locally Vite passes /api on to the server. */
const SERVER: string = import.meta.env.VITE_API_URL ?? '';

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const session = supabase ? (await supabase.auth.getSession()).data.session : null;
  let response: Response;
  try {
    response = await fetch(`${SERVER}/api${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error('We could not reach Findaly. Check your internet connection.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(data?.error ?? 'Something went wrong. Please try again.', response.status);
  return data as T;
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong.');
