import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { env } from './config/env.js';
import { allowClient } from './middleware/allowClient.js';
import { errorHandler, HttpError } from './middleware/errors.js';
import { configRoutes } from './routes/config.routes.js';
import { outreachRoutes } from './routes/messages.routes.js';
import { profileRoutes } from './routes/profile.routes.js';
import { searchRoutes } from './routes/searches.routes.js';
import { websiteRoutes } from './routes/websites.routes.js';

export const app = express();
app.disable('x-powered-by');
// Vercel puts one proxy in front of the app. Without this, all guests share one address.
if (env.production) app.set('trust proxy', 1);
app.use(allowClient);
app.use(express.json({ limit: '50kb' }));
app.use('/api', rateLimit({ windowMs: 60_000, limit: 180, standardHeaders: true, legacyHeaders: false }));

app.use('/api/config', configRoutes);
app.use('/api/searches', searchRoutes);
app.use('/api/websites', websiteRoutes);
app.use('/api/outreach', outreachRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api', () => {
  throw new HttpError(404, 'Not found.');
});

app.use(errorHandler);

/** Vercel starts the app from here. Locally, index.ts does. */
export default app;
