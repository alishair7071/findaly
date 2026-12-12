import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../config/env.js';
import { addCredits, totalSearchesToday } from '../database/usage.js';
import { HttpError } from '../middleware/errors.js';
import { findWebsite, typedAddress } from '../pipeline/findWebsite.js';
import { Web } from '../services/olostep.js';

export const websiteRoutes = Router();

const looking = rateLimit({
  windowMs: 60 * 60_000,
  limit: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'That is a lot of names. Please type the website address instead.' },
});

/** Turns what the founder typed into a website. An address comes straight back, a name is looked up. */
websiteRoutes.post('/', (req, res, next) => {
  const { text } = z.object({ text: z.string().trim().min(2).max(300) }).parse(req.body);
  const website = typedAddress(text);
  if (website) res.json({ website, options: [] });
  else next();
});

websiteRoutes.post('/', looking, async (req, res) => {
  if (!env.olostepKey) throw new HttpError(503, 'The Olostep key is missing on the server.');
  if ((await totalSearchesToday()) >= env.totalSearchesPerDay) {
    throw new HttpError(429, 'Findaly has reached its search limit for today. Please try again tomorrow.');
  }
  const web = new Web();
  try {
    res.json({ website: null, options: await findWebsite(String(req.body.text).trim().slice(0, 80), web) });
  } catch (error) {
    console.error('Website not looked up:', error);
    throw new HttpError(503, 'We could not look up this name right now. Please type the website address.');
  }
  await addCredits(web.usage.credits).catch((error: unknown) => console.error('Credits not counted:', error));
});
