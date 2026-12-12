import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { ask } from '../services/llm.js';
import type { Web } from '../services/olostep.js';
import type { FoundCompetitor, LlmUsage, Product, SearchHit, SearchPlan } from '../types.js';
import { domainOf, findName, nameKey, safeWebsite } from '../utils/text.js';

const MAX_COMPETITORS = 5;

const schema = z.object({
  competitors: z.array(
    z.object({
      name: z.string(),
      website: z.string().describe('The official website, for example https://example.com'),
      description: z.string().describe('What it sells, in at most 12 words'),
    }),
  ),
});

export async function findCompetitors(
  product: Product,
  plan: SearchPlan,
  web: Web,
  usage: LlmUsage,
): Promise<FoundCompetitor[]> {
  const queries = [
    `${product.name} alternatives ${product.category}`,
    plan.competitorQueries[0] ?? `best ${product.category}`,
  ];
  const found = await Promise.allSettled(queries.map((query) => web.search(query, { limit: 10 })));
  const hits = found.flatMap((result) => (result.status === 'fulfilled' ? result.value : []));
  const failed = found.find((result) => result.status === 'rejected');
  if (hits.length === 0 && failed) throw failed.reason;

  const { competitors } = await ask(
    schema,
    (maxChars) =>
      `List the 10 closest direct competitors of ${product.name}. ` +
      `They must sell the same kind of product to the same buyers. Leave out ${product.name} itself, ` +
      `review sites, blogs, agencies and general giants.\n\n` +
      `${product.name}: ${product.summary}\nCategory: ${product.category}\n` +
      `Names to consider: ${plan.competitorNames.join(', ') || 'none'}\n` +
      'Include every real competitor that several results name.\n\n<web>\n' +
      listHits(hits).slice(0, maxChars - 2000) +
      '\n</web>',
    usage,
  );

  const ownDomain = domainOf(product.website);
  const ranked = rankByMentions(competitors, hits)
    .filter((option) => nameKey(option.name) !== nameKey(product.name) && domainOf(option.website) !== ownDomain)
    .slice(0, MAX_COMPETITORS + 2);

  // The homepage must exist and carry the name. This catches websites the LLM made up.
  const checked = await Promise.all(
    ranked.map(async ({ name, website, description, sourceUrl }): Promise<FoundCompetitor | null> => {
      const home = await web.tryScrape(website);
      if (!findName(home, name, false)) return null;
      return { home, competitor: { id: randomUUID(), name, website, description, sourceUrl, removed: false } };
    }),
  );
  return checked.filter((option) => option !== null).slice(0, MAX_COMPETITORS);
}

interface Option {
  name: string;
  website: string;
  description: string;
}

/**
 * The LLM suggests competitors, but the web decides the order: the more search results name one, the higher it goes.
 * This keeps the result steady, because an LLM does not give the same list every time.
 */
export function rankByMentions(options: Option[], hits: SearchHit[]): (Option & { sourceUrl: string | null })[] {
  const seen = new Set<string>();
  return options
    .flatMap((option) => {
      const key = nameKey(option.name);
      const website = websiteInHits(option.name, hits) ?? safeWebsite(option.website);
      if (!key || !website || seen.has(key)) return [];
      seen.add(key);
      const named = hits.filter((hit) => findName(`${hit.title} ${hit.description}`, option.name, false));
      return [{ ...option, website, sourceUrl: named[0]?.url ?? null, mentions: named.length }];
    })
    .sort((a, b) => b.mentions - a.mentions)
    .map(({ mentions: _mentions, ...option }) => option);
}

/** Finds "firecrawl.dev" for "Firecrawl" in the results, so a wrong ending from the LLM does not matter. */
function websiteInHits(name: string, hits: SearchHit[]): string | null {
  const key = nameKey(name);
  const counts = new Map<string, number>();
  for (const hit of hits) {
    for (const match of `${hit.url} ${hit.description}`.matchAll(/[a-z0-9-]+(?:\.[a-z0-9-]+)+/gi)) {
      const domain = domainOf(match[0]);
      if (!domain || (nameKey(domain.split('.')[0] ?? '') !== key && nameKey(domain) !== key)) continue;
      counts.set(domain, (counts.get(domain) ?? 0) + 1);
    }
  }
  const best = [...counts].sort((a, b) => b[1] - a[1])[0];
  return best ? safeWebsite(best[0]) : null;
}

function listHits(hits: SearchHit[]): string {
  return hits.map((hit, i) => `${i + 1}. ${hit.title} | ${hit.url}\n${hit.description.slice(0, 500)}`).join('\n');
}
