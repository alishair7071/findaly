import type { Web } from '../services/olostep.js';
import type { SearchHit } from '../types.js';
import { cleanWebsite, findName, nameKey, plain, siteOf } from '../utils/text.js';

/** A website that may belong to the product. The founder decides whether it is the right one. */
export interface WebsiteOption {
  website: string;
  title: string;
  description: string;
}

const MAX_OPTIONS = 3;

/** These sites have a page about almost every product, so they are never its own website. */
export const DIRECTORIES =
  /^(linkedin|facebook|instagram|x|twitter|youtube|tiktok|pinterest|reddit|quora|medium|github|wikipedia|crunchbase|producthunt|g2|capterra|trustpilot|glassdoor|yelp|amazon|etsy|ebay|apple|google|microsoft)\./;

/** Returns the address when the founder typed one, and null when it is a name such as "Slack" or "Node.js". */
export function typedAddress(text: string): string | null {
  const typed = text.trim();
  if (/^https?:\/\//i.test(typed)) return cleanWebsite(typed);
  if (/\s/.test(typed)) return null;
  try {
    return cleanWebsite(typed);
  } catch {
    return null;
  }
}

/** Finds the website of a product by its name. Costs one Olostep search and no LLM call. */
export async function findWebsite(name: string, web: Web): Promise<WebsiteOption[]> {
  return pickWebsites(name, await web.search(`${name} official website`, { limit: 10 }));
}

/** An address that carries the name is the best sign. After that, a homepage whose title starts with the name. */
export function pickWebsites(name: string, hits: SearchHit[]): WebsiteOption[] {
  const key = nameKey(name);
  const sites = new Map<string, { score: number; depth: number; hit: SearchHit }>();
  for (const hit of hits) {
    const site = URL.canParse(hit.url) ? siteOf(hit.url) : null;
    if (!site || !key) continue;
    const label = nameKey(site.split('.')[0] ?? '');
    const depth = new URL(hit.url).pathname.split('/').filter(Boolean).length;

    let score = 0;
    if (label === key || nameKey(site) === key) score = 3;
    else if (DIRECTORIES.test(site)) continue;
    else if (key.length >= 4 && label.includes(key)) score = 2;
    else if (depth === 0 && findName(hit.title.slice(0, name.length + 2), name, false)) score = 1;
    if (score === 0) continue;

    // The page closest to the homepage describes the product best.
    const known = sites.get(site);
    if (!known || depth < known.depth) sites.set(site, { score, depth, hit });
  }
  return [...sites]
    .sort(([, a], [, b]) => b.score - a.score)
    .slice(0, MAX_OPTIONS)
    .map(([site, { hit }]) => ({
      website: `https://${site}`,
      title: plain(hit.title).slice(0, 120),
      description: plain(hit.description).slice(0, 220),
    }));
}
