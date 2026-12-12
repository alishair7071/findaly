import { createHash } from 'node:crypto';
import { Router, type Request } from 'express';
import { ipKeyGenerator } from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../config/env.js';
import { guestRunsToday, liveRunsOf, removeLiveRun, saveGuestChange } from '../database/liveRuns.js';
import { saveAllMessages } from '../database/messages.js';
import { createSearch, deleteSearch, listSearches, saveDecision, saveResults, setCompetitorRemoved } from '../database/searches.js';
import { countSearch, founderSearchesToday, totalSearchesToday } from '../database/usage.js';
import { founderOf, requireFounder } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { isDemo } from '../pipeline/demo.js';
import { rank } from '../pipeline/mergeLeads.js';
import { newRun, startRun, stopRun, viewOf, wentWrong } from '../pipeline/run.js';
import { providers } from '../services/llm.js';
import type { Start } from '../types.js';
import { cleanWebsite } from '../utils/text.js';
import { contactRoutes } from './contacts.routes.js';
import { findRun } from './findRun.js';
import { messageRoutes } from './messages.routes.js';

export const searchRoutes = Router();
searchRoutes.use('/:id/customers/:customerId/message', messageRoutes);
searchRoutes.use('/:id/customers/:customerId/contact', contactRoutes);

/** The guest's address as a one-way code, so the address itself is never stored. */
const guestOf = (req: Request) =>
  createHash('sha256').update(`${ipKeyGenerator(req.ip ?? '')} ${env.supabaseSecretKey}`).digest('hex').slice(0, 32);

const described = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(40).max(2000),
  place: z.string().trim().max(100).default(''),
});

/** A search starts from a website, or from a description when the product has none. */
function readStart(body: unknown): Start {
  const start = z
    .object({ website: z.string().min(3).max(300) })
    .or(z.object({ details: described }))
    .parse(body);
  return 'website' in start ? { website: cleanWebsite(start.website), details: null } : { website: null, ...start };
}

searchRoutes.post('/', async (req, res) => {
  const start = readStart(req.body);
  if (!env.olostepKey) throw new HttpError(503, 'The Olostep key is missing on the server.');
  if (providers.length === 0) throw new HttpError(503, 'No LLM key is set on the server.');

  const founderId = await founderOf(req);
  const guest = founderId ? null : guestOf(req);

  if (founderId) {
    if ((await liveRunsOf(founderId)).some((run) => run.status === 'running')) {
      throw new HttpError(409, 'Your last search is still running. Please wait for it to finish.');
    }
    if ((await founderSearchesToday(founderId)) >= env.founderSearchesPerDay) {
      throw new HttpError(429, `You have used your ${env.founderSearchesPerDay} searches for today.`);
    }
  } else if (guest && (await guestRunsToday(guest)).filter((run) => !wentWrong(run)).length >= env.guestSearchesPerDay) {
    throw new HttpError(429, 'You have used your free guest search for today. Log in to run more.');
  }
  if ((await totalSearchesToday()) >= env.totalSearchesPerDay) {
    throw new HttpError(429, 'Findaly has reached its search limit for today. Please try again tomorrow.');
  }

  await countSearch();
  const run = newRun(start, founderId);
  await startRun(run, guest);
  res.status(201).json({ id: run.id });
});

searchRoutes.get('/', async (req, res) => {
  const founderId = await requireFounder(req);
  const [searches, live] = await Promise.all([listSearches(founderId), liveRunsOf(founderId)]);
  res.json(
    searches.map((search) => {
      const run = live.find((one) => one.id === search.id);
      // The finished search is saved once, so only the live one knows the progress.
      return run ? { ...search, status: run.status, error: run.error, name: run.product?.name ?? search.name, steps: run.steps } : search;
    }),
  );
});

searchRoutes.get('/:id', async (req, res) => {
  res.json(viewOf(await findRun(req)));
});

searchRoutes.post('/:id/stop', async (req, res) => {
  const run = await findRun(req);
  if (run.status === 'running') await stopRun(run);
  res.json(viewOf(run));
});

searchRoutes.delete('/:id', async (req, res) => {
  const founderId = await requireFounder(req);
  const run = await findRun(req);
  if (run.founderId !== founderId) throw new HttpError(404, 'This search was not found.');
  if (run.status === 'running') throw new HttpError(409, 'Stop this search first.');
  await deleteSearch(run.id, founderId);
  await removeLiveRun(run.id);
  res.json({ ok: true });
});

/** The founder knows their market best, so they can put a customer back or take one out. */
searchRoutes.patch('/:id/customers/:customerId', async (req, res) => {
  const { kept } = z.object({ kept: z.boolean() }).parse(req.body);
  const run = await findRun(req);
  if (isDemo(run)) throw new HttpError(400, 'This is an example and cannot be changed.');
  if (run.status === 'running') throw new HttpError(409, 'Wait until the search has finished.');
  const customer = run.customers.find((candidate) => candidate.id === req.params.customerId);
  if (!customer) throw new HttpError(404, 'This customer was not found.');
  customer.status = kept ? 'kept' : 'rejected';
  customer.rejectReason = kept ? null : 'You removed this one';
  rank(run.customers);
  if (run.founderId) await saveDecision(customer, run.founderId);
  else await saveGuestChange(run);
  res.json(viewOf(run));
});

/** Saves a finished guest search to the account of the founder who just logged in. */
searchRoutes.post('/:id/save', async (req, res) => {
  const founderId = await requireFounder(req);
  const run = await findRun(req);
  if (isDemo(run)) throw new HttpError(400, 'This is an example. Run your own search to save it.');
  if (run.status === 'running') throw new HttpError(409, 'Wait until the search has finished.');
  if (!run.founderId) {
    run.founderId = founderId;
    try {
      await createSearch(run);
      await saveResults(run);
      await saveAllMessages(run);
      await removeLiveRun(run.id);
    } catch (error) {
      run.founderId = null;
      throw error;
    }
  }
  res.json(viewOf(run));
});

searchRoutes.patch('/:id/competitors/:competitorId', async (req, res) => {
  const { removed } = z.object({ removed: z.boolean() }).parse(req.body);
  const run = await findRun(req);
  const competitor = run.competitors.find((candidate) => candidate.id === req.params.competitorId);
  if (!competitor) throw new HttpError(404, 'This competitor was not found.');
  if (run.status === 'running') throw new HttpError(409, 'Wait until the search has finished.');
  if (isDemo(run)) throw new HttpError(400, 'This is an example and cannot be changed.');
  competitor.removed = removed;
  if (run.founderId) await setCompetitorRemoved(competitor.id, run.founderId, removed);
  else await saveGuestChange(run);
  res.json(viewOf(run));
});
