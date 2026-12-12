import { randomUUID } from 'node:crypto';
import { createSearch, saveProgress, saveResults } from '../database/searches.js';
import { addCredits } from '../database/usage.js';
import { SEARCH_CREDITS, Web } from '../services/olostep.js';
import type { FoundCompetitor, Item, Lead, Product, Run, SourceResult, Start } from '../types.js';
import { domainOf } from '../utils/text.js';
import { isDemo } from './demo.js';
import { extractLeads } from './extractLeads.js';
import { findCompetitors } from './findCompetitors.js';
import { filterCustomers } from './filterCustomers.js';
import { mergeLeads, rank, withoutRemovedCompetitors } from './mergeLeads.js';
import { researchCustomers } from './researchCustomers.js';
import { competitorCustomers } from './sources/competitorCustomers.js';
import { hiringPosts } from './sources/hiringPosts.js';
import { publicComplaints } from './sources/publicComplaints.js';
import { joinResults } from './sources/shared.js';
import { webSearch } from './sources/webSearch.js';
import { understandProduct } from './understandProduct.js';

/** Runs kept in memory. Guest runs live only here and disappear after KEEP_FOR. */
const runs = new Map<string, Run>();
const KEEP_FOR = 3 * 60 * 60_000;
const MAX_RUNS = 300;

export const getRun = (id: string) => runs.get(id);
export const forgetRun = (id: string) => runs.delete(id);

/** Runs the founder stopped. Work that has already started finishes, and nothing new begins. */
const stopped = new WeakSet<Run>();
const STOPPED = 'You stopped this search.';

export function stopRun(run: Run): void {
  stopped.add(run);
  run.status = 'failed';
  run.error = STOPPED;
}

/** A guest may try again after our mistake, but not after stopping the search themselves. */
export const wentWrong = (run: Run) => run.status === 'failed' && !stopped.has(run);

function continueOnly(run: Run): void {
  if (stopped.has(run)) throw new Error(STOPPED);
}

export const isRunning = (owner: (run: Run) => boolean) =>
  [...runs.values()].some((run) => run.status === 'running' && owner(run));

const STEPS: [key: string, label: string][] = [
  ['product', 'Understand the product'],
  ['competitors', 'Find competitors'],
  ['competitor_customer', "Read competitors' customer pages"],
  ['hiring', 'Search hiring posts'],
  ['complaint', 'Search public complaints'],
  ['web', 'Search the web'],
  ['list', 'Build the customer list'],
  ['filter', 'Remove companies that do not fit'],
  ['research', 'Research the best companies and check the proof'],
];

export function newRun(start: Start, founderId: string | null): Run {
  return {
    id: randomUUID(),
    founderId,
    productId: null,
    ...start,
    status: 'running',
    steps: STEPS.map(([key, label]) => ({ key, label, status: 'waiting', detail: '' })),
    product: null,
    plan: null,
    competitors: [],
    customers: [],
    notes: [],
    usage: { web: { credits: 0, searches: 0, scrapes: 0 }, llm: { calls: 0, models: [] } },
    error: null,
    createdAt: new Date().toISOString(),
  };
}

/** Registers the run and works in the background. The page asks for progress. */
export async function startRun(run: Run): Promise<void> {
  forgetOldRuns();
  runs.set(run.id, run);
  try {
    if (run.founderId) await createSearch(run);
  } catch (error) {
    runs.delete(run.id);
    throw error;
  }
  void work(run);
}

async function work(run: Run): Promise<void> {
  const web = new Web();
  run.usage.web = web.usage;
  const llm = run.usage.llm;
  try {
    const { product, plan } = await step(run, 'product', async () => {
      const result = await understandProduct(run, web, llm);
      run.product = result.product;
      run.plan = result.plan;
      return [result, result.product.name];
    });

    const found = await step(run, 'competitors', async (): Promise<[FoundCompetitor[], string]> => {
      const result = await findCompetitors(product, plan, web, llm);
      run.competitors = result.map(({ competitor }) => competitor);
      return [result, count(result.length, 'competitor')];
    });

    const notBuyers = [run.website, ...run.competitors.map((c) => c.website)].map(domainOf);

    // One failing source costs only its own customers.
    const source = async (key: string, find: () => Promise<SourceResult>): Promise<SourceResult> => {
      try {
        return await step(run, key, async () => {
          const result = await find();
          const pages = new Set([...result.items, ...result.leads.map((lead) => lead.proof)].map((from) => from.url));
          return [result, count(pages.size, 'page')];
        });
      } catch (error) {
        run.notes.push(`${labelOf(run, key)} did not work: ${messageOf(error)}`);
        return { leads: [], items: [] };
      }
    };
    const { leads, items } = joinResults(
      await Promise.all([
        source('competitor_customer', () => competitorCustomers(found, web)),
        source('hiring', () => hiringPosts(found, plan, web)),
        source('complaint', () => publicComplaints(found, plan, web)),
        source('web', () => webSearch(plan.customerQueries.slice(0, FIRST_SEARCHES), web, notBuyers)),
      ]),
    );

    await step(run, 'list', async () => {
      await addCustomers(run, product, leads, items);
      return [null, count(openCustomers(run).length, 'possible customer')];
    });

    await step(run, 'filter', async () => {
      await filterCustomers(run.customers, product, llm);
      rank(run.customers);
      return [null, `${openCustomers(run).length} left`];
    });

    await step(run, 'research', async () => {
      await researchUntilEnough(run, product, web);
      // Too few good customers: the agent searches again from other angles, once.
      const queries = [...plan.customerQueries.slice(FIRST_SEARCHES), ...plan.backupQueries].slice(0, searchesLeft(web));
      if (kept(run).length < ENOUGH && queries.length > 0) {
        run.notes.push(`Only ${kept(run).length} good customers at first, so Findaly searched again from other angles.`);
        try {
          const more = await webSearch(queries, web, notBuyers);
          await addCustomers(run, product, more.leads, more.items);
          await filterCustomers(run.customers, product, llm);
          await researchUntilEnough(run, product, web);
        } catch (error) {
          run.notes.push(`The second search stopped early: ${messageOf(error)}`);
        }
      }
      return [null, `${count(kept(run).length, 'good customer')}`];
    });
    continueOnly(run);
    run.status = 'done';
  } catch (error) {
    run.status = 'failed';
    run.error = messageOf(error);
    if (!stopped.has(run)) console.error(`Run ${run.id} failed:`, error);
  }
  if (run.founderId) {
    await saveResults(run).catch((error: unknown) => {
      run.error ??= 'This search could not be saved to your account.';
      console.error(`Run ${run.id} was not saved:`, error);
    });
  }
  await addCredits(web.usage.credits).catch((error: unknown) => console.error('Credits not counted:', error));
}

const ENOUGH = 10;
/** Web searches in the first pass. The others wait until we know that more companies are needed. */
const FIRST_SEARCHES = 2;
/** Credits kept for reading websites. A company we cannot read is a company we cannot recommend. */
const FOR_READING = 35;
const searchesLeft = (web: Web) => Math.max(0, Math.floor((web.left - FOR_READING) / SEARCH_CREDITS));

const RESEARCH_AT_ONCE = 20;
const RESEARCH_ROUNDS = 2;

const openCustomers = (run: Run) => run.customers.filter((customer) => customer.status !== 'rejected');
const kept = (run: Run) => run.customers.filter((customer) => customer.status === 'kept' && customer.kind === 'company');

/** Reads new pages and joins what they name with the customers we already have. */
async function addCustomers(run: Run, product: Product, leads: Lead[], items: Item[]): Promise<void> {
  const read = await extractLeads(items, product, run.usage.llm).catch((error: unknown) => {
    if (leads.length === 0) throw error;
    run.notes.push(`Some pages were not read: ${messageOf(error)}`);
    return { leads: [], dropped: 0, unread: 0 };
  });
  if (read.dropped) run.notes.push(`${read.dropped} dropped because the quote or name was not on the page.`);
  if (read.unread) run.notes.push(`${count(read.unread, 'page')} not read because of the LLM limit.`);
  run.customers = mergeLeads([...leads, ...read.leads], product, run.competitors, run.customers);
}

/** Researches the most promising companies first and stops when there are enough good ones. */
async function researchUntilEnough(run: Run, product: Product, web: Web): Promise<void> {
  for (let round = 0; round < RESEARCH_ROUNDS && kept(run).length < ENOUGH; round++) {
    const next = run.customers
      .filter((customer) => customer.status === 'candidate' && customer.kind === 'company' && !customer.research)
      // Hiring for this work is the strongest sign of need, so those companies never miss their turn.
      .sort((x, y) => Number(y.sources.includes('hiring')) - Number(x.sources.includes('hiring')))
      // Without credits to read them, the others stay open instead of being judged unseen.
      .slice(0, Math.min(RESEARCH_AT_ONCE, web.left));
    if (next.length === 0) return;
    continueOnly(run);
    await researchCustomers(next, product, web, run.usage.llm);
    rank(run.customers);
  }
}

async function step<T>(run: Run, key: string, action: () => Promise<[T, string]>): Promise<T> {
  const current = run.steps.find((candidate) => candidate.key === key);
  if (!current) throw new Error(`Unknown step ${key}`);
  continueOnly(run);
  current.status = 'running';
  try {
    const [result, detail] = await action();
    current.status = 'done';
    current.detail = detail;
    return result;
  } catch (error) {
    current.status = 'failed';
    current.detail = messageOf(error);
    throw error;
  } finally {
    if (run.founderId) {
      await saveProgress(run).catch((error: unknown) => console.error('Progress not saved:', error));
    }
  }
}

/** What the page shows. Credits, LLM calls and technical notes stay on the server. Removing a competitor changes the list without a new search. */
export function viewOf(run: Run) {
  const { founderId, productId: _productId, plan: _plan, usage: _usage, notes: _notes, ...rest } = run;
  return { ...rest, demo: isDemo(run), saved: founderId !== null, customers: withoutRemovedCompetitors(run.customers, run.competitors) };
}

const labelOf = (run: Run, key: string) => run.steps.find((candidate) => candidate.key === key)?.label ?? key;
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong.');

function forgetOldRuns(): void {
  for (const [id, run] of runs) {
    const old = Date.now() - Date.parse(run.createdAt) > KEEP_FOR;
    if (run.status !== 'running' && (old || runs.size >= MAX_RUNS)) runs.delete(id);
  }
}
