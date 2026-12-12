import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

/** A whole guest search through the real API, with a small fake web and a fake LLM. */

const PAGES: Record<string, string> = {
  'https://olostep.com': `# Olostep\n${'Olostep is a web data API for AI teams. '.repeat(8)}Trusted by Gumloop.`,
  'https://firecrawl.dev': 'Firecrawl turns websites into data. [Customers](/customers) Trusted by many customers.',
  'https://firecrawl.dev/customers': 'Zapier powers its chatbots with Firecrawl. [Read](/customers/zapier) Gumloop scrapes the web with Firecrawl.',
  'https://jobs.ashbyhq.com/reo-dev/1': 'We need experience with Firecrawl and Exa. Join us.',
  'https://acme.com': 'Acme. The research platform that sales leaders use to prepare for every single meeting they have, in every market and language that they sell to. Our agents read thousands of websites for sales teams. Write to hello@acme.com.',
  'https://jobs.ashbyhq.com/firecrawl/2': 'Work at Firecrawl on web scraping.',
};

vi.mock('../src/config/env.js', async (load) => {
  const { env } = await load<typeof import('../src/config/env.js')>();
  return {
    env: { ...env, olostepKey: 'test', supabaseUrl: '', supabaseSecretKey: '', guestSearchesPerDay: 1, totalSearchesPerDay: 5 },
  };
});

vi.mock('../src/services/olostep.js', () => ({
  SEARCH_CREDITS: 15,
  Web: class {
    usage = { credits: 0, searches: 0, scrapes: 0 };
    left = 200;
    async search(_query: string, options: { domains?: string[] }) {
      this.usage.credits += 15;
      const site = options.domains?.[0] ?? '';
      if (site === 'reddit.com') throw new Error('Reddit is not available');
      if (site === 'jobs.ashbyhq.com') {
        return ['reo-dev/1', 'firecrawl/2'].map((path) => ({ url: `https://${site}/${path}`, title: 'Engineer', description: '' }));
      }
      return [{ url: 'https://news.com/a', title: 'AI startups', description: 'Acme builds research agents for sales teams.' }];
    }
    async scrape(url: string) {
      return PAGES[url] ?? '';
    }
    tryScrape = this.scrape;
  },
}));

vi.mock('../src/services/llm.js', () => ({
  providers: [{ name: 'fake', maxChars: 50_000 }],
  readers: [{ name: 'fake', maxChars: 50_000 }],
  ask: async (_schema: unknown, prompt: (max: number) => string) => {
    const text = prompt(50_000);
    if (text.startsWith('Write a first email')) {
      // The first try invents a number. The second one is honest.
      const body = text.includes('was refused') ? 'Your agents read thousands of websites.' : 'We are 73% cheaper.';
      return { subject: 'Web data for your agents', body };
    }
    if (text.startsWith('Understand')) {
      return {
        name: 'Olostep', summary: 'Web data API.', category: 'web scraping API', customerTypes: [],
        existingCustomers: ['Gumloop', 'Invented Customer'], competitorNames: ['Firecrawl'],
        competitorQueries: ['q'], customerQueries: ['q'], backupQueries: [], hiringTerm: 'web scraping', problem: 'scraping is hard',
      };
    }
    if (text.startsWith('List')) {
      return {
        competitors: [
          { name: 'Firecrawl', website: 'firecrawl.dev', description: 'Scraping API' },
          { name: 'Made Up', website: 'madeup.com', description: 'Not real' },
        ],
      };
    }
    // Both judging prompts number their customers as "1. Name".
    const numbered = [...text.matchAll(/^(\d+)\. (.+?)(?: \((?:company|person)\).*)?$/gm)].map((m) => ({ number: Number(m[1]), name: m[2]! }));
    if (text.includes('possible customers with the evidence')) {
      return {
        answers: numbered.map(({ number, name }) => ({
          number, fit: 8, verdict: name === 'Zapier' ? 'giant' : 'possible', website: `https://${name.toLowerCase().replace(' ', '-')}.com`,
        })),
      };
    }
    if (text.includes('Check each company below')) {
      return {
        answers: numbered.map(({ number }) => ({
          number, sameCompany: true, what: 'Builds agents', why: 'Needs web data', quote: 'Our agents read thousands of websites', fit: 8, problem: null,
        })),
      };
    }
    // Every source is read on its own.
    const lead = { item: 1, kind: 'company', website: null };
    if (!text.includes('type="web"')) {
      return { leads: [{ ...lead, name: 'Gumloop', quote: 'Gumloop scrapes the web with Firecrawl' }] };
    }
    return {
      leads: [
        { ...lead, name: 'Acme', quote: 'Acme builds research agents' },
        { ...lead, name: 'Ghost', quote: 'Ghost needs scraping badly' },
      ],
    };
  },
}));

let base = '';
let close = () => {};

beforeAll(async () => {
  const { app } = await import('../src/app.js');
  const server = app.listen(0);
  await new Promise((done) => server.once('listening', done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  close = () => server.close();
});
afterAll(() => close());

const post = (body: unknown) =>
  fetch(`${base}/searches`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

it('refuses bad input, unknown searches and private pages', async () => {
  expect((await post({ website: 'http://localhost' })).status).toBe(400);
  expect((await post({})).status).toBe(400);
  expect((await post({ details: { name: 'Soap', description: 'Too short' } })).status).toBe(400);
  expect((await fetch(`${base}/searches/not-an-id`)).status).toBe(404);
  expect((await fetch(`${base}/searches/${crypto.randomUUID()}`)).status).toBe(404);
  expect((await fetch(`${base}/searches`)).status).toBe(401);
  expect((await fetch(`${base}/profile`, { headers: { Authorization: 'Bearer wrong' } })).status).toBe(401);
});

it('turns a name into websites the founder can choose from', async () => {
  const find = async (text: string) =>
    (
      await fetch(`${base}/websites`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      })
    ).json();
  expect(await find('www.Olostep.com/pricing')).toEqual({ website: 'https://www.olostep.com', options: [] });
  expect(await find('News')).toMatchObject({ website: null, options: [{ website: 'https://news.com' }] });
  expect(await find('Unknown Name')).toEqual({ website: null, options: [] });
});

it('finds proven customers for a guest', async () => {
  const started = await post({ website: 'olostep.com' });
  expect(started.status).toBe(201);
  const { id } = await started.json();
  const load = async () => (await fetch(`${base}/searches/${id}`)).json();
  await vi.waitFor(async () => expect((await load()).status).not.toBe('running'), { timeout: 5000 });
  const run = await load();

  expect(run.error).toBeNull();
  expect(run.competitors.map((c: { name: string }) => c.name)).toEqual(['Firecrawl']);
  expect(run.product.existingCustomers).toEqual(['Gumloop']);

  const names = (status: string) =>
    run.customers.filter((c: { status: string }) => c.status === status).map((c: { name: string }) => c.name);
  expect(names('kept')).toEqual(['Reo Dev', 'Acme']);
  expect(names('rejected').sort()).toEqual(['Gumloop', 'Zapier']);
  expect(run.customers.find((c: { name: string }) => c.name === 'Acme')).toMatchObject({
    website: 'https://acme.com',
    research: { quote: 'Our agents read thousands of websites', email: 'hello@acme.com' },
  });

  // One broken source is reported and does not stop the others.
  expect(run.steps.find((s: { key: string }) => s.key === 'complaint').status).toBe('failed');
  const { getLiveRun } = await import('../src/database/liveRuns.js');
  const notes = (await getLiveRun(id))?.notes.join(' ');
  expect(notes).toContain('Reddit is not available');
  expect(notes).toContain('1 dropped');
  // Costs are for us, not for the founder.
  expect(run).not.toHaveProperty('usage');
  expect(run).not.toHaveProperty('notes');

  // A message is written on request, checked, and kept with the customer.
  const acme = run.customers.find((c: { name: string }) => c.name === 'Acme');
  const address = `${base}/searches/${id}/customers/${acme.id}/message`;
  const json = { 'Content-Type': 'application/json' };
  const message = await (await fetch(address, { method: 'POST', headers: json, body: '{}' })).json();
  expect(message).toMatchObject({ kind: 'email', to: 'hello@acme.com', subject: 'Web data for your agents' });
  expect(message.body).toContain('Hi Acme team,\n\nYour agents read thousands of websites.\n\nBest,\nYour name');
  const changed = { to: null, subject: 'Hello', body: 'My own words' };
  expect((await fetch(address, { method: 'PUT', headers: json, body: JSON.stringify(changed) })).status).toBe(200);
  expect((await load()).customers.find((c: { name: string }) => c.name === 'Acme').message).toMatchObject(changed);
  expect((await fetch(address, { method: 'PATCH', headers: json, body: '{"status":"sent"}' })).status).toBe(200);
  expect((await load()).customers.find((c: { name: string }) => c.name === 'Acme').message.status).toBe('sent');
  const rejected = run.customers.find((c: { name: string }) => c.name === 'Zapier').id;
  expect((await fetch(`${base}/searches/${id}/customers/${rejected}/message`, { method: 'POST', headers: json, body: '{}' })).status).toBe(404);

  // The founder can put a customer back and take it out again.
  const decide = async (kept: boolean) =>
    (await fetch(`${base}/searches/${id}/customers/${rejected}`, { method: 'PATCH', headers: json, body: JSON.stringify({ kept }) })).json();
  const zapier = (view: { customers: { name: string }[] }) => view.customers.find((c) => c.name === 'Zapier');
  expect(zapier(await decide(true))).toMatchObject({ status: 'kept', rejectReason: null });
  expect(zapier(await decide(false))).toMatchObject({ status: 'rejected', rank: null });
  expect((await fetch(`${base}/searches/${id}`, { method: 'DELETE' })).status).toBe(401);

  // Removing the competitor removes what was found only through it.
  const toggled = await fetch(`${base}/searches/${id}/competitors/${run.competitors[0].id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: '{"removed":true}',
  });
  expect((await toggled.json()).customers.map((c: { name: string }) => c.name)).toEqual(['Acme']);

  // The guest has used today's search.
  expect((await post({ website: 'olostep.com' })).status).toBe(429);
});

it('searches from a description when there is no website', async () => {
  const { newRun, startRun } = await import('../src/pipeline/run.js');
  const details = { name: 'Cedar Soap', description: 'Handmade cedar soap bars for small hotels and gift shops.', place: 'Lahore' };
  const run = newRun({ website: null, details }, null);
  await startRun(run);
  await vi.waitFor(() => expect(run.status).not.toBe('running'), { timeout: 5000 });
  expect(run.error).toBeNull();
  expect(run.product).toMatchObject({ name: 'Cedar Soap', website: null });
  expect(run.plan?.jobQuery).toBe('web scraping job');
  const customer = run.customers.find(({ status }) => status === 'kept')!;
  const { writeMessage } = await import('../src/pipeline/writeMessage.js');
  const message = await writeMessage(customer, run.product!, null, null, run.usage.llm);
  expect(message.body.endsWith('Best,\nYour name\nCedar Soap')).toBe(true);
});

it('stops a search when the founder asks', async () => {
  const { newRun, startRun, stopRun } = await import('../src/pipeline/run.js');
  const run = newRun({ website: 'https://olostep.com', details: null }, null);
  await startRun(run);
  await stopRun(run);
  await new Promise((done) => setTimeout(done, 100));
  expect(run).toMatchObject({ status: 'failed', error: 'You stopped this search.', customers: [] });
});
