import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { saveGuestChange } from '../database/liveRuns.js';
import { saveResearch } from '../database/searches.js';
import { addCredits } from '../database/usage.js';
import { HttpError } from '../middleware/errors.js';
import { isDemo } from '../pipeline/demo.js';
import { searchContacts } from '../pipeline/findContacts.js';
import { SEARCH_CREDITS, Web } from '../services/olostep.js';
import { findRun } from './findRun.js';

/** Looks for the person to write to at one company, when the founder asks for it. */
export const contactRoutes = Router({ mergeParams: true });

const looking = rateLimit({
  windowMs: 60 * 60_000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'That is a lot of people. Please continue in an hour.' },
});

contactRoutes.post<{ id: string; customerId: string }>('/', looking, async (req, res) => {
  const run = await findRun(req);
  if (isDemo(run)) throw new HttpError(400, 'This is an example and cannot be changed.');
  if (run.status === 'running' || !run.product) throw new HttpError(409, 'Wait until the search has finished.');
  const customer = run.customers.find((candidate) => candidate.id === req.params.customerId);
  if (!customer?.research || !customer.website) throw new HttpError(404, 'This customer was not found.');

  // The same company is never paid for twice.
  if (!customer.research.contact) {
    const web = new Web(SEARCH_CREDITS);
    try {
      await searchContacts([customer], run.product, web, run.usage.llm);
    } catch (error) {
      console.error('Contact not found:', error);
      throw new HttpError(503, 'We could not look this up right now. Please try again in a minute.');
    } finally {
      await addCredits(web.usage.credits).catch((error: unknown) => console.error('Credits not counted:', error));
    }
    if (customer.research.contact) {
      if (run.founderId) await saveResearch(customer, run.founderId);
      else await saveGuestChange(run);
    }
  }
  res.json(customer.research);
});
