import { z } from 'zod';
import { askInParts, isLarge } from '../services/askInParts.js';
import { providers, readers } from '../services/llm.js';
import type { Item, Lead, LlmUsage, Product, Source } from '../types.js';
import { domainOf, findName, nameKey, realQuote, safeWebsite, sentenceWith } from '../utils/text.js';
import { DIRECTORIES } from './findWebsite.js';

const schema = z.object({
  leads: z.array(
    z.object({
      item: z.number().int().describe('Number of the item that names this lead'),
      kind: z.enum(['company', 'person']),
      name: z.string().describe('Exactly as written in the item. For a person, their username'),
      website: z.string().nullable().describe('Official website if you are sure, otherwise null'),
      quote: z.string().describe('One short passage copied word for word from the item, 12 to 160 characters'),
    }),
  ),
});

type Answer = z.infer<typeof schema>;

/** Reads pages and returns the customers they name. */
export async function extractLeads(
  items: Item[],
  product: Product,
  usage: LlmUsage,
): Promise<{ leads: Lead[]; dropped: number; unread: number }> {
  if (items.length === 0) return { leads: [], dropped: 0, unread: 0 };
  // A large LLM reads each source on its own, because one clear task at a time finds more names.
  // A small free plan reads them mixed and one after another, so that no source is left out.
  const groups = isLarge(readers) ? bySource(items) : [takeTurns(items)];
  const results = await Promise.allSettled(
    groups.map((group) =>
      askInParts({
        schema,
        items: group,
        format,
        intro: instructions(product, new Set(group.map((item) => item.source))),
        usage,
        // People rarely complain in clear words, so the few threads go to the best LLM.
        list: group[0]?.source === 'complaint' ? providers : readers,
        maxItems: 12,
      }),
    ),
  );
  const worked = results.filter((result) => result.status === 'fulfilled').map((result) => result.value);
  if (worked.length === 0) throw (results[0] as PromiseRejectedResult).reason;

  const parts = worked.flatMap((result) => result.parts);
  const read = parts.reduce((sum, part) => sum + part.batch.length, 0);
  const checked = parts.flatMap(({ batch, answer }) => answer.leads.map((option) => checkLead(option, batch)));
  const leads = checked.filter((lead) => lead !== null);
  return { leads: withoutJoinedNames(leads), dropped: checked.length - leads.length, unread: items.length - read };
}

/** Logo rows have no commas, so "Ada 11x" can be two companies read as one. Both are already in the list. */
export function withoutJoinedNames(leads: Lead[]): Lead[] {
  const names = new Set(leads.map((lead) => nameKey(lead.name)));
  return leads.filter((lead) => {
    const words = lead.name.split(' ');
    return !words.some((_, i) => i > 0 && [words.slice(0, i), words.slice(i)].every((part) => names.has(nameKey(part.join(' ')))));
  });
}

/** Code decides whether the LLM told the truth: the name and the quote must be in the item. */
export function checkLead(option: Answer['leads'][number], batch: Item[]): Lead | null {
  // LLMs sometimes copy a real quote but give the wrong number, so look for the item that really has both.
  const isIn = (item: Item) => findName(item.text, option.name) && realQuote(item.text, option.quote);
  const numbered = batch[option.item - 1];
  const item = numbered && isIn(numbered) ? numbered : (batch.find(isIn) ?? numbered);
  if (!item) return null;
  // Only complaints can come from a person. Elsewhere we look for companies.
  if (option.kind === 'person' && item.source !== 'complaint') return null;

  // Search results often leave out the username, so a person may stay unnamed. A company never may.
  const name = findName(item.text, option.name) ?? (option.kind === 'person' ? unnamed(item.url) : null);
  if (!name || name.length > 60) return null;

  // On a customer page the name itself is the proof. Code copies that passage when the LLM's quote misses it.
  let quote = realQuote(item.text, option.quote);
  if (item.source === 'competitor_customer' && !(quote && findName(quote, name))) {
    quote = sentenceWith(item.text, name, 160);
  }
  if (!quote) return null;

  const own = item.source === 'web' && option.kind === 'company' ? websiteOnPage(item, name) : null;
  const website = own ?? safeWebsite(option.website);
  const domain = domainOf(website);
  const seen = own !== null || (domain !== null && (domainOf(item.url) === domain || item.text.toLowerCase().includes(domain)));
  return {
    kind: option.kind,
    name,
    website: seen ? website : null,
    websiteGuess: seen ? null : website,
    proof: { source: item.source, url: item.url, quote, competitor: item.competitor, date: item.date ?? null },
  };
}

/** "Someone in r/startups" tells the founder more than "Someone on Reddit". */
function unnamed(url: string): string {
  const community = url.match(/reddit\.com\/(r\/\w+)/)?.[1];
  return community ? `Someone in ${community}` : 'Someone on Hacker News';
}

/** The company's own website, when the page belongs to the company or links to it. Nothing is guessed here. */
export function websiteOnPage({ url, links = [] }: Pick<Item, 'url' | 'links'>, name: string): string | null {
  const key = nameKey(name);
  const isNamed = (address: string) => {
    const label = nameKey(domainOf(address)?.split('.')[0] ?? '');
    return label === key || (key.length >= 4 && label.includes(key));
  };
  if (isNamed(url)) return safeWebsite(url);
  const page = domainOf(url);
  const own = links.find(
    (link) =>
      domainOf(link.url) !== page &&
      !DIRECTORIES.test(domainOf(link.url) ?? '') &&
      (isNamed(link.url) || nameKey(link.text) === key),
  );
  return own ? safeWebsite(own.url) : null;
}

function instructions(product: Product, sources: Set<Source>): string {
  const rules: Partial<Record<Source, string>> = {
    competitor_customer:
      'every company shown as a customer of that website: logo names, case studies and people quoted with their ' +
      'company. List all of them, small ones too. Skip partners, investors and tools.',
    complaint:
      'every person who uses such a tool for their own work, or is looking for one, and wants something better, with ' +
      'the passage where they say it. Asking for an alternative, or saying their tool is costly, limited or failing, ' +
      'counts. Skip opinions, jokes and news about the companies that make the tools. The name is their username, or "unknown" if it is not shown. Use ' +
      'kind "company" only if they say which company they work for. Skip people who are announcing, selling or ' +
      'recommending a tool they made.',
    web:
      `companies that would use ${product.name} inside their own product or daily work. Skip everyone who sells the ` +
      `same kind of thing as ${product.name} or a tool for the same job, and skip publishers, directories, ` +
      'investors, agencies and famous giants.',
  };
  return (
    `Find possible customers for ${product.name}. ${product.summary}\n` +
    `Good customers: ${product.customerTypes.map((type) => type.name).join('; ')}\n\n` +
    'Read every numbered item and list the leads it names.\n' +
    [...sources].map((source) => `- ${source}: ${rules[source]}\n`).join('') +
    'The quote must be copied exactly from the same item and must support the lead. Skip a lead if you cannot quote it.\n\n'
  );
}

const format = (item: Item, index: number) =>
  `<web item="${index + 1}" type="${item.source}">\n${item.title}\n${item.text}\n</web>`;

const bySource = (items: Item[]) => Object.values(Object.groupBy(items, (item) => item.source)) as Item[][];

/** Mixes the sources, so a small limit never leaves one source completely unread. */
export function takeTurns(items: Item[]): Item[] {
  const groups = bySource(items);
  const longest = Math.max(0, ...groups.map((group) => group.length));
  return Array.from({ length: longest }, (_, i) => groups.flatMap((group) => group[i] ?? [])).flat();
}
