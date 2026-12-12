import type { Request } from 'express';
import { z } from 'zod';
import { getLiveRun } from '../database/liveRuns.js';
import { loadRun } from '../database/searches.js';
import { founderOf } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { DEMO_ID, demoRun } from '../pipeline/demo.js';
import type { Run } from '../types.js';

/** Guests open their run by its random id. A founder's run opens only for that founder. */
export async function findRun(req: Request<{ id: string }>): Promise<Run> {
  const missing = new HttpError(404, 'This search was not found. Guest searches are kept for a short time only.');
  if (req.params.id === DEMO_ID) {
    const demo = demoRun();
    if (!demo) throw missing;
    return demo;
  }
  const id = z.uuid().safeParse(req.params.id);
  if (!id.success) throw missing;
  const founderId = await founderOf(req);
  const run = (await getLiveRun(id.data)) ?? (founderId ? await loadRun(id.data, founderId) : null);
  if (!run || (run.founderId && run.founderId !== founderId)) throw missing;
  return run;
}
