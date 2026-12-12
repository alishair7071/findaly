import type { Web } from '../../services/olostep.js';
import type { FoundCompetitor, Lead, SearchHit, SourceResult } from '../../types.js';
import { around, domainOf, findName, links, nameKey, plain, sentenceWith } from '../../utils/text.js';
import { joinResults } from './shared.js';

const CUSTOMER_PAGE = /\/(customers?|customer-stories|case-stud(y|ies)|success-stories|stories|wall-of-love)(\/|$)/i;
const COMPETITORS_TO_READ = 3;

/** Source 1: the companies each competitor shows as its customers. */
export async function competitorCustomers(found: FoundCompetitor[], web: Web): Promise<SourceResult> {
  // A product of a giant, such as Microsoft Teams, shows the customers of the whole giant. They are too big to sell to.
  const focused = [...found].sort((a, b) => Number(hasOwnWebsite(b)) - Number(hasOwnWebsite(a)));
  const results = await Promise.all(
    focused.slice(0, COMPETITORS_TO_READ).map(async ({ competitor, home }): Promise<SourceResult> => {
      const domain = domainOf(competitor.website);
      let urls = links(home, competitor.website)
        .filter((link) => domainOf(link.url) === domain && CUSTOMER_PAGE.test(new URL(link.url).pathname))
        .map((link) => link.url);
      // Guessing the usual address costs 1 credit. A search costs 15, so it comes second.
      if (urls.length === 0) {
        const usual = new URL('/customers', competitor.website).href;
        if (isCustomerPage(await web.tryScrape(usual))) urls = [usual];
      }
      if (urls.length === 0 && domain) {
        const hits = await web
          .search(`${competitor.name} customers case studies`, { limit: 8, domains: [domain] })
          .catch(() => [] as SearchHit[]);
        urls = hits.map((hit) => hit.url).filter((url) => /customer|case-stud|stor(y|ies)|how-/i.test(url));
      }
      // The shortest address is usually the overview page that lists everyone.
      const unique = new Map(urls.map((url) => [url.replace(/^https?:\/\/(www\.)?|\/$/g, ''), url]));
      urls = [...unique.values()].sort((a, b) => a.length - b.length).slice(0, 3);
      const texts = await Promise.all(urls.map((url) => web.tryScrape(url)));

      // The homepage is only useful near words that introduce customers.
      const pages = [
        {
          url: competitor.website,
          raw: home,
          text: around(home, ['customers', 'trusted by', 'used by', 'case stud'], 400, 3000),
        },
        ...urls.map((url, i) => ({ url, raw: texts[i] ?? '', text: plain(texts[i] ?? '').slice(0, i === 0 ? 9000 : 3500) })),
      ];
      return {
        leads: pages.flatMap((page) => namesInLinks(page.raw, page.url, competitor.name)),
        items: pages
          .filter((page) => page.text)
          .map((page) => ({
            source: 'competitor_customer' as const,
            url: page.url,
            title: `Page on the website of ${competitor.name}`,
            text: page.text,
            competitor: competitor.name,
          })),
      };
    }),
  );
  return joinResults(results);
}

function hasOwnWebsite({ competitor }: FoundCompetitor): boolean {
  const label = nameKey(domainOf(competitor.website)?.split('.')[0] ?? '');
  const name = nameKey(competitor.name);
  return label !== '' && (name.includes(label) || label.includes(name));
}

const isCustomerPage = (page: string) =>
  page.length > 800 && /customer|case stud/i.test(page) && !/\b404\b|not found/i.test(plain(page).slice(0, 400));

/** Reads "/customers/zapier" links. The name must also be written on the page. */
export function namesInLinks(markdown: string, pageUrl: string, competitor: string): Lead[] {
  const domain = domainOf(pageUrl);
  const leads = new Map<string, Lead>();
  for (const link of links(markdown, pageUrl)) {
    const slug = new URL(link.url).pathname.match(
      /\/(?:customers?|customer-stories|case-stud(?:y|ies)|success-stories)\/([a-z0-9-]+)\/?$/i,
    )?.[1];
    if (!slug || slug.length > 30 || domainOf(link.url) !== domain) continue;
    const name = findName(markdown, slug.replaceAll('-', ' '), false);
    // A name in small letters is usually an ordinary word, not a company.
    if (!name || name === name.toLowerCase()) continue;
    // The link usually reads "How Zapier builds ...", which is the clearest proof.
    const quote = findName(link.text, name) && link.text.length > name.length + 12 ? link.text : sentenceWith(markdown, name, 160);
    if (!quote || quote.length < 12) continue;
    leads.set(slug, {
      kind: 'company',
      name,
      website: null,
      websiteGuess: null,
      proof: { source: 'competitor_customer', url: pageUrl, quote, competitor },
    });
  }
  return [...leads.values()];
}
