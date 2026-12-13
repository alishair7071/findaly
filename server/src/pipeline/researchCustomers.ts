import { z } from 'zod';
import { askInParts } from '../services/askInParts.js';
import type { Web } from '../services/olostep.js';
import type { Customer, LlmUsage, Product } from '../types.js';
import { addDetails } from './contactDetails.js';
import { contactPages, realWebsite } from './findContacts.js';
import { domainOf, findName, mainText, nameKey, plain, publicEmail, realQuote, safeWebsite } from '../utils/text.js';

/** Lowest fit a company needs to reach the founder. */
const GOOD_FIT = 7;

const schema = z.object({
  answers: z.array(
    z.object({
      number: z.number().int(),
      // Writing both down first makes the LLM compare them, instead of trusting an equal name.
      evidenceSays: z.string().describe('What the company in the evidence does, in at most 8 words'),
      homepageSays: z.string().describe('What the company on the homepage does, in at most 8 words, or "no homepage"'),
      sameCompany: z.boolean().describe('False if there is no homepage, or it belongs to another company than the one in the evidence'),
      what: z.string().describe('What the company does, in at most 12 words'),
      why: z
        .string()
        .describe('One short sentence to the founder: what this company would use the product for, based on the text'),
      quote: z
        .string()
        .nullable()
        .describe('Passage copied word for word from its homepage that shows why it needs the product, 12 to 160 characters. Null if no passage shows it'),
      fit: z.number().int().describe('0 to 10. 9: clearly needs it now. 7: likely. 5: you are only guessing. 0: no need'),
      problem: z.string().nullable().describe('If fit is below 7: why it does not fit, in at most 10 words. Else null'),
    }),
  ),
});

interface Page {
  customer: Customer;
  website: string | null;
  text: string;
  email: string | null;
  team?: string | null;
  contact?: string | null;
  info?: string[];
  home?: string;
}

/** Reads each company's own homepage with Olostep, then checks whether it really needs the product. */
export async function researchCustomers(
  customers: Customer[],
  product: Product,
  web: Web,
  usage: LlmUsage,
): Promise<void> {
  const pages = await Promise.all(customers.map((customer) => readHomepage(customer, web)));
  const { parts } = await askInParts({
    schema,
    items: pages,
    format: describe,
    intro:
      `A founder sells ${product.name}: ${product.summary}\n` +
      `Best customers: ${product.customerTypes.map((type) => `${type.name} (${type.why})`).join('; ')}\n\n` +
      'Check each company below and give one answer for every number. Be strict: the founder wants a few great ' +
      'customers, not many average ones.\n' +
      `- Give a low fit to companies that sell what ${product.name} sells, huge corporations, and companies ` +
      'with no clear use for it. Never reject a whole kind of business, such as agencies, without a reason.\n' +
      '- Paying a competitor, or hiring people to build this kind of system themselves, is strong proof of need. ' +
      'Never mark a company down for it.\n' +
      '- The best customers above are examples, not a limit. A company from any other industry that pays a competitor ' +
      'or hires for this work has shown the need: give it 7 or more. Go lower only if it is huge, sells the same ' +
      `thing, or the evidence shows it wants something that ${product.name} does not offer.\n` +
      '- Many companies share a name. If the evidence is about trading and the homepage about gates, they are two ' +
      'companies. Then set sameCompany to false, ignore the ' +
      'homepage completely, and judge only by the evidence.\n' +
      '- A slogan is not proof, and neither is an offer, a sign-up line or delivery information. The quote must show an ' +
      'activity of the company that needs this product. Use null when no passage shows one.\n' +
      '- "why" must name the real use, such as "It tracks hotel rates in 72 countries, so it needs fresh price data". ' +
      'Never say they are unhappy or want to switch unless the evidence says so.\n\n',
    usage,
    maxItems: 10,
  });

  for (const { batch, answer } of parts) {
    for (const result of answer.answers) {
      const page = batch[result.number - 1];
      if (page) judge(page, result);
    }
  }
}

async function readHomepage(customer: Customer, web: Web): Promise<Page> {
  const known = customer.website ?? customer.websiteGuess;
  for (const website of new Set([...(known ? [known] : []), ...likelyWebsites(customer.name)])) {
    const home = await web.tryScrape(website, website === known ? undefined : GUESS_TIMEOUT);
    if (home.length < 200 || !isNamedOn(home, customer.name)) continue;
    const text = (mainText(home) || plain(home)).slice(0, 2500);
    const own = realWebsite(home, website, customer.name);
    return { customer, website: own, text, email: publicEmail(home, domainOf(own)), ...contactPages(home, own), home };
  }
  return { customer, website: null, text: '', email: null };
}

/** A guess is often wrong, so it gets less time than a known address. */
const GUESS_TIMEOUT = 10_000;

/** Most startups use their own name as the address. The LLM then checks that it is the same company. */
export function likelyWebsites(name: string): string[] {
  const key = nameKey(name);
  // "Gong.io" is an address already, and "Reo-dev" is the address reo.dev.
  const inName = safeWebsite(name.trim().replace(/[\s-]+/g, '.'));
  return [inName, safeWebsite(`${key}.com`), safeWebsite(`${key}.ai`)].filter((website) => website !== null).slice(0, 3);
}

/** "Stack AI" may write itself "StackAI". */
function isNamedOn(home: string, name: string): boolean {
  const key = nameKey(name);
  return findName(home, name, false) !== null || (key.length >= 6 && nameKey(plain(home)).includes(key));
}

type Answer = Omit<z.infer<typeof schema>['answers'][number], 'evidenceSays' | 'homepageSays'>;

/** Shop and newsletter lines stand on almost every website, so they prove nothing about this company. */
const SAYS_NOTHING =
  /\b(sign(ing)? up|subscribe|newsletter|log ?in|add to cart|checkout|free (shipping|trial|delivery)|discount|\d+% off|download the app|app runterladen|all rights reserved)\b/i;

/** The LLM gives an opinion. Code makes the decision. */
export function judge(page: Page, answer: Answer): void {
  const { customer } = page;
  const hasPage = page.text !== '' && answer.sameCompany;
  const copied = hasPage && answer.quote ? realQuote(page.text, answer.quote) : null;
  const quote = copied && !SAYS_NOTHING.test(copied) ? copied : null;
  customer.fit = Math.min(10, Math.max(0, answer.fit));
  customer.website = hasPage ? page.website : null;
  customer.research = {
    what: answer.what,
    why: answer.why,
    quote,
    email: hasPage ? page.email : null,
    emailUrl: hasPage && page.email ? page.website : null,
    teamUrl: hasPage ? page.team : null,
    contactUrl: hasPage ? page.contact : null,
    infoUrls: hasPage ? page.info : [],
  };
  if (hasPage && page.home && page.website) {
    addDetails(customer.research, [{ url: page.website, markdown: page.home }], page.website, customer.name);
  }

  // A company found only by web search has shown no sign of need yet, so its own site must prove it.
  const ownDomain = domainOf(customer.website);
  const hasOwnWords = quote !== null || customer.proofs.some((p) => ownDomain !== null && domainOf(p.url) === ownDomain);
  const needsProof = customer.sources.every((source) => source === 'web') && !hasOwnWords;
  if (customer.fit < GOOD_FIT) reject(customer, answer.problem ?? 'No clear need for this product');
  else if (needsProof) reject(customer, hasPage ? 'No proof of need on its own website' : 'We could not find its website');
  else customer.status = 'kept';
}

function reject(customer: Customer, reason: string): void {
  customer.status = 'rejected';
  customer.rejectReason = reason;
}

function describe({ customer, website, text }: Page, index: number): string {
  const proofs = customer.proofs.slice(0, 2).map((proof) => {
    const from = proof.competitor && proof.source === 'competitor_customer' ? `customer of ${proof.competitor}` : proof.source;
    return `${from}: "${proof.quote.slice(0, 200)}"`;
  });
  return (
    `${index + 1}. ${customer.name}\n<web>Evidence: ${proofs.join(' / ')}\n${customer.about ? `About the company: ${customer.about}\n` : ''}` +
    (text ? `Homepage ${website}: ${text}` : 'Homepage: not found, use only the evidence') +
    '</web>'
  );
}
