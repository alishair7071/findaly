import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { saveGuestChange } from '../database/liveRuns.js';
import { saveResearch } from '../database/searches.js';
import { addCredits } from '../database/usage.js';
import { HttpError } from '../middleware/errors.js';
import { isDemo } from '../pipeline/demo.js';
import { searchContacts, searchEmail } from '../pipeline/findContacts.js';
import { SEARCH_CREDITS, Web } from '../services/olostep.js';
import { findRun } from './findRun.js';

/** Looks for the person or the email of one company, when the founder asks for it. */
export const contactRoutes = Router({ mergeParams: true });

const looking = rateLimit({
  windowMs: 60 * 60_000,
  limit: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'That is a lot of lookups. Please continue in an hour.' },
});

contactRoutes.post<{ id: string; customerId: string }>('/', looking, async (req, res) => {
  const { find } = z.object({ find: z.enum(['person', 'email']) }).parse(req.body);
  const run = await findRun(req);
  if (isDemo(run)) throw new HttpError(400, 'This is an example and cannot be changed.');
  if (run.status === 'running' || !run.product) throw new HttpError(409, 'Wait until the search has finished.');
  const customer = run.customers.find((candidate) => candidate.id === req.params.customerId);
  if (!customer?.research || !customer.website) throw new HttpError(404, 'This customer was not found.');

  // The same company is never paid for twice.
  const { research } = customer;
  if (find === 'person' ? !research.contact : !research.email && !research.emailSearched) {
    const web = new Web(SEARCH_CREDITS);
    try {
      if (find === 'person') await searchContacts([customer], run.product, web, run.usage.llm);
      else await searchEmail(customer, web);
    } catch (error) {
      console.error('Contact not found:', error);
      throw new HttpError(503, 'We could not look this up right now. Please try again in a minute.');
    } finally {
      await addCredits(web.usage.credits).catch((error: unknown) => console.error('Credits not counted:', error));
    }
    if (run.founderId) await saveResearch(customer, run.founderId);
    else {
      // A guest's search is saved as a whole, so a message written during the lookup must be read again first.
      const latest = await findRun(req);
      const same = latest.customers.find((candidate) => candidate.id === customer.id);
      if (same) same.research = research;
      await saveGuestChange(latest);
    }
  }
  res.json(research);
});
