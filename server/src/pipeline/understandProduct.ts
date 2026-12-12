import { z } from 'zod';
import { ask } from '../services/llm.js';
import type { Web } from '../services/olostep.js';
import type { Details, LlmUsage, Product, SearchPlan, Start } from '../types.js';
import { domainOf, findName, links, plain } from '../utils/text.js';

const USEFUL_PAGES = /\/(customers?|case-stud|stories|about|product|features|solutions|use-cases|pricing)/i;

const schema = z.object({
  name: z.string().describe('The product or company name as written on the site'),
  summary: z.string().describe('What it does and for whom, in at most 2 short sentences'),
  category: z.string().describe('2 to 5 words a buyer would search, for example "web scraping API"'),
  customerTypes: z
    .array(z.object({ name: z.string(), why: z.string().describe('Why they need it, in one short sentence') }))
    .describe(
      'The 3 kinds of company most likely to pay. Name them by what they make, so a stranger could search for them: ' +
        '"AI sales prospecting tools" or "retail price tracking startups", never "AI startups", "enterprises" or "SaaS companies"',
    ),
  existingCustomers: z.array(z.string()).describe('Companies the site names as customers or shows as logos'),
  competitorNames: z
    .array(z.string())
    .describe('Up to 6 direct competitors selling the same kind of product. General knowledge is allowed here'),
  competitorQueries: z.array(z.string()).describe('2 web searches that would list direct competitors'),
  customerQueries: z
    .array(z.string())
    .describe(
      '3 web searches that find companies which would BUY this product. Describe what the buyer itself makes or does, ' +
        'not the product. For a payments API write "online marketplace startups", never "payments API". ' +
        'Be specific about the kind of startup or business',
    ),
  backupQueries: z.array(z.string()).describe('3 more searches for buyers, written the same way, from different angles'),
  hiringTerm: z
    .string()
    .describe(
      '1 to 3 words found in job posts of companies that need this, such as "web scraping". Empty if companies do not ' +
        'hire people for this kind of work, for example when the product is soap or furniture',
    ),
  problem: z.string().describe('The problem it solves, in at most 8 words, as an unhappy person would write it'),
});

export async function understandProduct(
  { website, details }: Start,
  web: Web,
  usage: LlmUsage,
): Promise<{ product: Product; plan: SearchPlan }> {
  const pages = details ? [inWords(details)] : await readWebsite(website ?? '', web);
  const intro = details ? DESCRIBED : `Understand this company and plan how to find its customers.\nWebsite: ${website}\n\n`;

  const answer = await ask(
    schema,
    (maxChars) => {
      const share = Math.floor(Math.min(maxChars - 2500, 24_000) / pages.length);
      return intro + pages.map((page) => `<web>${page.slice(0, share)}</web>`).join('\n');
    },
    usage,
  );

  const everything = pages.join(' ');
  return {
    product: {
      name: details?.name ?? answer.name,
      website,
      summary: answer.summary,
      category: answer.category,
      customerTypes: answer.customerTypes.slice(0, 4),
      existingCustomers: answer.existingCustomers.filter((name) => findName(everything, name, false)),
    },
    plan: {
      competitorNames: answer.competitorNames.slice(0, 6),
      competitorQueries: answer.competitorQueries.slice(0, 2),
      customerQueries: answer.customerQueries.slice(0, 3),
      backupQueries: answer.backupQueries.slice(0, 3),
      hiringTerm: answer.hiringTerm,
      // Companies that need software hire engineers for it. For anything else that word finds the wrong jobs.
      jobQuery: details ? `${answer.hiringTerm} job` : `${answer.hiringTerm} engineer job`,
      problem: answer.problem,
    },
  };
}

const DESCRIBED =
  'Understand this product and plan how to find its customers. It has no website, so the founder described it.\n' +
  'It may be a physical product or a service. Then the best customers are businesses that buy it for their work or to ' +
  'sell it again, such as shops, restaurants, hotels, offices or distributors. Never name private people as customers.\n' +
  'If it is sold in one place only, put that place in every customer and backup search.\n\n';

const inWords = ({ name, description, place }: Details) =>
  plain(`${name}. ${description}${place ? ` Sold in: ${place}.` : ''}`);

/** The homepage and up to three pages that say more about the product and its customers. */
async function readWebsite(website: string, web: Web): Promise<string[]> {
  const home = await web.scrape(website);
  if (plain(home).length < 200) {
    throw new Error('We could not read enough text on that website. Check the address and try again.');
  }

  const domain = domainOf(website);
  const more = [...new Set(links(home, website).map((link) => link.url))]
    .filter((url) => domainOf(url) === domain && USEFUL_PAGES.test(new URL(url).pathname))
    .sort((a, b) => a.length - b.length)
    .slice(0, 3);
  const others = await Promise.all(more.map((url) => web.tryScrape(url)));
  return [home, ...others].map(plain).filter(Boolean);
}
