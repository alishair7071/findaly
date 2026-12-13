import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { getProfile } from '../database/founders.js';
import { saveGuestChange } from '../database/liveRuns.js';
import { listMessages, saveMessage, saveStatus, saveText } from '../database/messages.js';
import { requireFounder } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { isDemo } from '../pipeline/demo.js';
import { writeMessage } from '../pipeline/writeMessage.js';
import type { Customer, Message, Run } from '../types.js';
import { findRun } from './findRun.js';

/** Outreach messages. They are written only when the founder asks, and Findaly never sends them. */
export const messageRoutes = Router({ mergeParams: true });

type Params = { id: string; customerId: string };

function customerOf(run: Run, id: string | undefined): Customer {
  const customer = run.customers.find((candidate) => candidate.id === id);
  if (!customer || customer.status !== 'kept') throw new HttpError(404, 'This customer was not found.');
  return customer;
}

const writing = rateLimit({
  windowMs: 60 * 60_000,
  limit: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'That is a lot of messages. Please continue in an hour.' },
});

messageRoutes.post<Params>('/', writing, async (req, res) => {
  const { previous, linkedin } = z
    .object({ previous: z.string().max(5000).nullish(), linkedin: z.boolean().default(false) })
    .parse(req.body ?? {});
  const run = await findRun(req);
  const customer = customerOf(run, req.params.customerId);
  if (!run.product) throw new HttpError(409, 'Wait until the search has finished.');
  const profile = run.founderId ? await getProfile(run.founderId) : null;
  let message: Message;
  try {
    message = await writeMessage(customer, run.product, profile, previous ?? null, run.usage.llm, linkedin);
  } catch (error) {
    console.error('Message not written:', error);
    throw new HttpError(503, 'The message could not be written right now. Please try again in a minute.');
  }
  // The demo is shared by everyone, so nothing is stored there.
  if (!isDemo(run)) {
    customer.message = message;
    if (run.founderId) await saveMessage(customer.id, run.founderId, message);
    else {
      // A guest's search is saved as a whole, so a contact found during the writing must be read again first.
      const latest = await findRun(req);
      customerOf(latest, customer.id).message = message;
      await saveGuestChange(latest);
    }
  }
  res.json(message);
});

/** Saves the founder's own changes. */
messageRoutes.put<Params>('/', async (req, res) => {
  const changes = z
    .object({ to: z.email().max(200).nullable(), subject: z.string().max(300), body: z.string().min(1).max(5000) })
    .parse(req.body);
  const run = await findRun(req);
  const customer = customerOf(run, req.params.customerId);
  if (!isDemo(run)) {
    if (!customer.message) throw new HttpError(404, 'This message was not found.');
    Object.assign(customer.message, changes);
    if (run.founderId) await saveText(customer.id, run.founderId, customer.message);
    else await saveGuestChange(run);
  }
  res.json({ ok: true });
});

/** The founder sends the message and then says so here. */
messageRoutes.patch<Params>('/', async (req, res) => {
  const { status } = z.object({ status: z.enum(['draft', 'sent', 'replied']) }).parse(req.body);
  const run = await findRun(req);
  const customer = customerOf(run, req.params.customerId);
  if (!isDemo(run)) {
    if (!customer.message) throw new HttpError(404, 'This message was not found.');
    customer.message.status = status;
    if (run.founderId) await saveStatus(customer.id, run.founderId, status);
    else await saveGuestChange(run);
  }
  res.json({ ok: true });
});

/** The Outreach page: every message the founder has written. */
export const outreachRoutes = Router();
outreachRoutes.get('/', async (req, res) => {
  res.json(await listMessages(await requireFounder(req)));
});
