import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { getProfile, updateProfile } from '../database/founders.js';
import { founderSearchesToday } from '../database/usage.js';
import { requireFounder } from '../middleware/auth.js';
import { cleanWebsite } from '../utils/text.js';

export const profileRoutes = Router();

profileRoutes.get('/', async (req, res) => {
  const founderId = await requireFounder(req);
  const [profile, used] = await Promise.all([getProfile(founderId), founderSearchesToday(founderId)]);
  res.json({ ...profile, searches: { used, limit: env.founderSearchesPerDay } });
});

profileRoutes.patch('/', async (req, res) => {
  const field = z.string().trim().max(120);
  const profile = z.object({ name: field, company: field, role: field, website: field }).parse(req.body);
  const website = profile.website && cleanWebsite(profile.website);
  res.json(await updateProfile(await requireFounder(req), { ...profile, website }));
});
