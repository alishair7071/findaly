import { Router } from 'express';
import { env } from '../config/env.js';
import { loginEnabled } from '../database/client.js';
import { providers } from '../services/llm.js';

export const configRoutes = Router();

/** Public settings the client needs before it can start. */
configRoutes.get('/', (_req, res) => {
  res.json({
    login: loginEnabled ? { url: env.supabaseUrl, key: env.supabasePublishableKey } : null,
    ready: { olostep: env.olostepKey !== '', llm: providers.map((provider) => provider.name) },
  });
});
