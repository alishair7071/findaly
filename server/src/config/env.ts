import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';

config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

const text = (name: string, fallback = '') => process.env[name]?.trim() || fallback;

/** Values separated by commas, such as models in the order to try them. */
const list = (name: string, fallback = '') =>
  text(name, fallback)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const number = (name: string, fallback: number) => {
  const value = Number(text(name));
  return text(name) && Number.isFinite(value) ? value : fallback;
};

export const env = {
  // The host chooses the port. In development it must match the proxy in client/vite.config.ts.
  port: process.env.NODE_ENV === 'production' ? number('PORT', 8787) : 8787,
  production: process.env.NODE_ENV === 'production',
  olostepKey: text('OLOSTEP_API_KEY'),
  /** Where the web app runs, when it is not on the same address as this API. */
  clientUrls: list('CLIENT_URL').map((url) => url.replace(/\/$/, '')),
  llmOrder: list('LLM_ORDER', 'gemini,groq,openai,anthropic').map((name) => name.toLowerCase()),
  llm: {
    gemini: { key: text('GEMINI_API_KEY'), models: list('GEMINI_MODEL', 'gemini-4-hydrogen,gemini-3.5-flash,gemini-3.5-flash-lite,gemini-3.1-flash-lite') },
    groq: { key: text('GROQ_API_KEY'), models: list('GROQ_MODEL', 'openai/gpt-oss-120b,openai/gpt-oss-20b') },
    openai: { key: text('OPENAI_API_KEY'), models: list('OPENAI_MODEL', 'gpt-6-luna') },
    anthropic: { key: text('ANTHROPIC_API_KEY'), models: list('ANTHROPIC_MODEL', 'claude-haiku-5-5') },
  },
  supabaseUrl: text('SUPABASE_URL'),
  supabasePublishableKey: text('SUPABASE_PUBLISHABLE_KEY'),
  supabaseSecretKey: text('SUPABASE_SECRET_KEY'),
  guestSearchesPerDay: number('GUEST_SEARCHES_PER_DAY', 1),
  founderSearchesPerDay: number('FOUNDER_SEARCHES_PER_DAY', 3),
  totalSearchesPerDay: number('TOTAL_SEARCHES_PER_DAY', 10),
  maxCreditsPerSearch: number('MAX_CREDITS_PER_SEARCH', 250),
};
