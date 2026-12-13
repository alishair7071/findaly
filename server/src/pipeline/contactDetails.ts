import type { Research } from '../types.js';
import { domainOf, findName, isEmailOf, links, nameKey, publicEmail } from '../utils/text.js';

/** A page as Olostep returned it. The markdown still has its links, and many addresses stand only in a link. */
export interface RawPage {
  url: string;
  markdown: string;
}

/** These sites sell addresses that they often only guess, so nothing on them counts as published. */
const EMAIL_DATABASES =
  /(rocketreach|contactout|lusha|hunter|zoominfo|apollo|signalhire|leadiq|adapt|getemail|email-format|clodura|aeroleads|datanyze|kaspr|snov|skrapp|uplead|lead411|seamless|salesql|getprospect|anymailfinder|findymail|prospeo|wiza|nymeria|swordfish|finalscout)\./i;

/** Adds what the company's own pages publish: an email, a phone number and its profiles. Never replaces what is known. */
export function addDetails(research: Research, pages: RawPage[], website: string, name: string): void {
  const person = research.contact?.name;
  for (const { url, markdown } of pages) {
    const email = publicEmail(markdown, domainOf(website), person);
    // The person's own address is better than a shared inbox.
    if (email && (!research.email || (isEmailOf(email, person) && !isEmailOf(research.email, person)))) {
      research.email = email;
      research.emailUrl = url;
    }
    research.phone ??= phoneOn(markdown);
    const addresses = links(markdown, url).map((link) => link.url);
    research.linkedin ??= companyLinkedin(addresses, website, name);
    research.x ??= companyX(addresses, website, name);
    if (research.contact && person) research.contact.linkedin ??= personLinkedin(addresses, person);
  }
}

/** Finds a published email in search results. Every address must belong to the company's own domain. */
export function emailInHits(hits: RawPage[], website: string, person?: string): { email: string; url: string } | null {
  const found = hits.flatMap(({ url, markdown }) => {
    if (EMAIL_DATABASES.test(`${domainOf(url)}.`)) return [];
    const email = publicEmail(markdown, domainOf(website), person);
    return email ? [{ email, url }] : [];
  });
  return found.find(({ email }) => isEmailOf(email, person)) ?? found[0] ?? null;
}

/** Only a number the page offers for calling. Other digits on a page can mean anything. */
export function phoneOn(markdown: string): string | null {
  const written = markdown.match(/\]\(tel:([^)\s]+)/i)?.[1];
  if (!written) return null;
  let number = written;
  try {
    number = decodeURIComponent(written);
  } catch {
    // Shown as it is written.
  }
  const digits = number.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15 ? number.replace(/[^\d+().\s-]/g, '').trim() : null;
}

const isOwnHandle = (handle: string, website: string, name: string) => {
  const key = nameKey(handle);
  const label = nameKey(domainOf(website)?.split('.')[0] ?? '');
  return key.length > 1 && [nameKey(name), label].some((own) => own.length > 1 && (key.includes(own) || (key.length > 3 && own.includes(key))));
};

/** A homepage also links to its customers and partners, so the profile must carry the company's name. */
function companyLinkedin(addresses: string[], website: string, name: string): string | null {
  const slugs = addresses.flatMap((url) => url.match(/linkedin\.com\/company\/([^/?#]+)/i)?.[1] ?? []);
  const own = slugs.find((slug) => isOwnHandle(slug, website, name));
  return own ? `https://www.linkedin.com/company/${own}` : null;
}

function companyX(addresses: string[], website: string, name: string): string | null {
  const handles = addresses.flatMap((url) => url.match(/^https?:\/\/(?:www\.)?(?:x|twitter)\.com\/(\w{1,15})\/?(?:\?|$)/i)?.[1] ?? []);
  const own = handles.find((handle) => !/^(intent|share|home|search)$/i.test(handle) && isOwnHandle(handle, website, name));
  return own ? `https://x.com/${own}` : null;
}

/** The address of a profile must carry the last name. */
export function personLinkedin(addresses: string[], person: string): string | null {
  const last = nameKey(person.trim().split(/\s+/).at(-1) ?? '');
  const slug = addresses
    .flatMap((url) => url.match(/linkedin\.com\/in\/([^/?#]+)/i)?.[1] ?? [])
    .find((part) => last.length > 2 && nameKey(part).includes(last));
  return slug ? `https://www.linkedin.com/in/${slug}` : null;
}

/** In search results the page itself says whose profile it is, and where they work. */
export function linkedinInHits(hits: RawPage[], person: string, company: string): string | null {
  const own = hits.find(
    ({ url, markdown }) =>
      /linkedin\.com\/in\/[^/?#]+/i.test(url) && findName(markdown.slice(0, 120), person, false) && findName(markdown, company, false),
  );
  const slug = own?.url.match(/linkedin\.com\/in\/([^/?#]+)/i)?.[1];
  return slug ? `https://www.linkedin.com/in/${slug}` : null;
}
