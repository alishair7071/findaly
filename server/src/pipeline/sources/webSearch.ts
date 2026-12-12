import type { Web } from '../../services/olostep.js';
import type { Item, SourceResult } from '../../types.js';
import { DIRECTORIES } from '../findWebsite.js';
import { domainOf, links, plain } from '../../utils/text.js';
import { searchAll } from './shared.js';

const LIST_TITLE = /\b(top|best|list of|\d{2,})\b.*\b(startups?|companies|tools|platforms|agencies|brands)\b/i;

/** Source 4: a plain web search for the kind of company that buys. */
export async function webSearch(queries: string[], web: Web, skipDomains: (string | null)[] = []): Promise<SourceResult> {
  const found = await searchAll(queries, web, { limit: 12 });
  const hits = found.filter((hit) => !skipDomains.includes(domainOf(hit.url)) && !DIRECTORIES.test(domainOf(hit.url) ?? ''));
  const lists = new Set(hits.filter((hit) => LIST_TITLE.test(hit.title)).slice(0, 3));
  const items = await Promise.all(
    hits.map(async (hit): Promise<Item> => {
      const page = lists.has(hit) ? await web.tryScrape(hit.url) : '';
      const text = `${plain(hit.title)}. ${plain(hit.description).slice(0, 500)} ${plain(page).slice(0, 3500)}`.trim();
      return { source: 'web', url: hit.url, title: hit.title, text, competitor: null, links: links(page, hit.url) };
    }),
  );
  return { leads: [], items };
}
