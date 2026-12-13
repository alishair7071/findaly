import { z } from 'zod';
import { askInParts } from '../services/askInParts.js';
import { SEARCH_CREDITS, type Web } from '../services/olostep.js';
import type { Contact, Customer, LlmUsage, Product } from '../types.js';
import { addDetails, emailInHits, linkedinInHits, type RawPage } from './contactDetails.js';
import { around, domainOf, findName, links, nameKey, plain } from '../utils/text.js';

const schema = z.object({
  answers: z.array(
    z.object({
      number: z.number().int(),
      name: z.string().nullable().describe('Full name as written in the text. Null if no employee is named'),
      role: z.string().nullable().describe('Their job title copied from next to the name, such as "Co-founder & CTO"'),
    }),
  ),
});

const TEAM_PAGE = /\/(our-)?(team|about|about-us|leadership|people|founders|company|story|who-we-are)\/?$/i;
const CONTACT_PAGE = /\/(contact|contact-us|contacts|get-in-touch|contact-sales|talk-to-us|talk-to-sales)\/?$/i;
/** Most companies must name an email in their legal pages, even when they hide it everywhere else. */
const INFO_PAGE = /\/(support|help|imprint|impressum|legal|privacy|privacy-policy|terms|terms-of-service|terms-of-use|terms-and-conditions)\/?$/i;
const MAX_INFO_PAGES = 3;
const ROLE_WORDS = ['founder', 'CEO', 'CTO', 'chief', 'head of', 'VP ', 'director'];
const SLOW_PAGE = 12_000;
const PAGE_LENGTH = 5000;
/** A job title stands right before or after the name. */
const NEAR = 160;
/** Searches for people cost as much as 15 pages, so only the best customers get one. The founder can ask for more. */
const MAX_SEARCHES = 5;

interface Page extends RawPage {
  text: string;
}
interface Read {
  customer: Customer;
  pages: Page[];
}

/** The pages of a website that name its people and say how to write to them. */
export function contactPages(home: string, website: string): { team: string | null; contact: string | null; info: string[] } {
  const own = links(home, website).filter((link) => domainOf(link.url) === domainOf(website));
  const first = (wanted: RegExp) =>
    own
      .map((link) => link.url)
      .filter((url) => wanted.test(new URL(url).pathname))
      .sort((a, b) => a.length - b.length)[0] ?? null;
  const info = [...new Set(own.map((link) => link.url))]
    .filter((url) => INFO_PAGE.test(new URL(url).pathname))
    // "/support" and "/imprint" name an inbox for people. Terms come last.
    .sort((a, b) => Number(/terms/i.test(a)) - Number(/terms/i.test(b)) || Number(/privacy/i.test(a)) - Number(/privacy/i.test(b)))
    .slice(0, MAX_INFO_PAGES);
  return { team: first(TEAM_PAGE), contact: first(CONTACT_PAGE), info };
}

/** "retell.com" only leads to retellai.com. The links on the page show the address that the company really uses. */
export function realWebsite(home: string, website: string, name: string): string {
  const key = nameKey(name);
  const count = new Map<string, number>();
  for (const { url } of links(home, website)) {
    const domain = domainOf(url);
    const label = nameKey(domain?.split('.')[0] ?? '');
    if (domain && domain !== domainOf(website) && (label === key || label === `${key}ai`)) {
      count.set(domain, (count.get(domain) ?? 0) + 1);
    }
  }
  const [domain, times] = [...count].sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
  return times >= 3 ? `https://${domain}` : website;
}

/**
 * Finds the person to write to. The company's own pages come first, because they cost 1 credit each.
 * Credits that are left pay for searches about the best customers that name nobody on their website.
 */
export async function findContacts(customers: Customer[], product: Product, web: Web, usage: LlmUsage): Promise<void> {
  const known = customers.filter((customer) => customer.website && customer.research);
  const reads = await Promise.all(known.map((customer) => readOwnPages(customer, web)));
  const collect = () => {
    for (const { customer, pages } of reads) {
      if (customer.research && customer.website) addDetails(customer.research, pages, customer.website, customer.name);
    }
  };
  collect();
  await Promise.all([pickPeople(reads, product, usage), ...known.map((customer) => readInfoPages(customer, web))]);
  // Now that the person is known, their own email and profile can be told from the others.
  collect();

  const places = Math.min(MAX_SEARCHES, Math.floor(web.left / SEARCH_CREDITS));
  const nameless = known.filter((customer) => !customer.research?.contact).slice(0, places);
  await searchContacts(nameless, product, web, usage);
}

/** The legal and support pages, one after another, until one of them shows an email. */
async function readInfoPages({ website, research, name }: Customer, web: Web): Promise<void> {
  for (const url of research?.infoUrls ?? []) {
    if (!website || !research || research.email || web.left <= SEARCH_CREDITS) return;
    addDetails(research, [{ url, markdown: await web.tryScrape(url, SLOW_PAGE) }], website, name);
  }
}

/** One Olostep search for an email that somebody published. Nothing is guessed. Also finds the person's profile. */
export async function searchEmail({ website, research, name }: Customer, web: Web): Promise<void> {
  if (!website || !research) return;
  const person = research.contact?.name;
  const domain = domainOf(website);
  const found = await web.search(`${person ? `${person} ` : ''}${name} contact email "@${domain}"`, { limit: 10 });
  const hits = found.filter((hit) => URL.canParse(hit.url)).map((hit) => ({ url: hit.url, markdown: `${hit.title}. ${hit.description}` }));
  research.emailSearched = true;
  const email = emailInHits(hits, website, person);
  if (email) Object.assign(research, { email: email.email, emailUrl: email.url });
  if (research.contact && person) research.contact.linkedin ??= linkedinInHits(hits, person, name);
}

/** One Olostep search for each customer. */
export async function searchContacts(customers: Customer[], product: Product, web: Web, usage: LlmUsage): Promise<void> {
  const reads = await Promise.all(
    customers.map(async (customer): Promise<Read> => {
      const query = `founder CEO of ${customer.name} (${domainOf(customer.website)})`;
      const hits = await web.search(query, { limit: 8 }).catch(() => []);
      const pages = hits
        .map((hit) => {
          const markdown = `${hit.title}. ${hit.description}`;
          return { url: hit.url, markdown, text: plain(markdown).slice(0, 1200) };
        })
        .filter(({ url, text }) => URL.canParse(url) && findName(text, customer.name, false));
      return { customer, pages };
    }),
  );
  await pickPeople(reads, product, usage);
  for (const { customer, pages } of reads) {
    const contact = customer.research?.contact;
    if (contact) contact.linkedin ??= linkedinInHits(pages, contact.name, customer.name);
  }
}

async function readOwnPages(customer: Customer, web: Web): Promise<Read> {
  const { website, research } = customer;
  const urls = [research?.teamUrl ?? `${website}/about`];
  if (research?.contactUrl && !research.email) urls.push(research.contactUrl);
  const pages = await Promise.all(
    urls.map(async (url): Promise<Page> => {
      const markdown = web.left > 0 ? await web.tryScrape(url, SLOW_PAGE) : '';
      return { url, markdown, text: plain(markdown) };
    }),
  );
  return { customer, pages: pages.filter(({ text }) => text.length > 100) };
}

async function pickPeople(reads: Read[], product: Product, usage: LlmUsage): Promise<void> {
  const items = reads.filter((read) => read.pages.length > 0);
  if (items.length === 0) return;
  const { parts } = await askInParts({
    schema,
    items,
    format: describe,
    intro:
      `A founder wants to write to each company below about ${product.name}: ${product.summary}\n` +
      'Pick the one person at each company who would decide about buying it, and give one answer for every number.\n' +
      '- In a small company that is the founder, CEO or CTO. Otherwise it is the head of the team that would use it.\n' +
      '- Only people who work at that company now. Never investors, advisers, customers who are quoted, authors of ' +
      'articles, or people from another company with the same name.\n' +
      '- Copy the full name and the role. If the text names no such person with a role, use null. Never use your own knowledge.\n\n',
    usage,
    maxItems: 8,
  });
  for (const { batch, answer } of parts) {
    for (const { number, name, role } of answer.answers) {
      const read = batch[number - 1];
      const contact = read && name && role ? checkContact(read.pages, name, role) : null;
      if (contact && read?.customer.research) read.customer.research.contact = contact;
    }
  }
}

/** Code decides: the full name and the role must really stand next to each other on the page. */
export function checkContact(pages: Pick<Page, 'url' | 'text'>[], name: string, role: string): Contact | null {
  if (!/\S\s+\S/.test(name.trim()) || name.length > 60 || role.length > 80) return null;
  for (const { url, text } of pages) {
    const written = findName(text, name, false);
    if (!written) continue;
    for (let at = text.indexOf(written); at !== -1; at = text.indexOf(written, at + written.length)) {
      const near = text.slice(Math.max(0, at - NEAR), at + written.length + NEAR);
      // "Co-founders Ann and Bo" names two co-founders.
      if (findName(near, role, false) ?? findName(near, `${role}s`, false)) {
        return { name: withoutCapitals(name.trim()), role: role.trim(), url };
      }
    }
  }
  return null;
}

/** "DAN LEE" is a style of the page, not how Dan writes his name. */
const withoutCapitals = (name: string) =>
  name === name.toUpperCase() ? name.toLowerCase().replace(/(?<!\p{L})\p{L}/gu, (letter) => letter.toUpperCase()) : name;

const describe = ({ customer, pages }: Read, index: number) =>
  `${index + 1}. ${customer.name}: ${customer.research?.what ?? ''}\n<web>` +
  `${pages.map(({ url, text }) => `${url}\n${text.length > PAGE_LENGTH ? around(text, ROLE_WORDS, 250, PAGE_LENGTH) : text}`).join('\n\n')}</web>`;
