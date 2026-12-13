import { parse } from 'tldts';

export class BadInput extends Error {}

/** Turns "Example.com/pricing" into "https://example.com". Only public websites are allowed. */
export function cleanWebsite(input: string): string {
  const raw = input.trim();
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    throw new BadInput('Enter a website address, for example olostep.com.');
  }
  const host = parse(url.hostname);
  if (host.isIp || !host.domain || !host.isIcann || url.username || url.port) {
    throw new BadInput('Enter a public website address, for example olostep.com.');
  }
  return `https://${url.hostname.toLowerCase()}`;
}

/** Like cleanWebsite, but for addresses nobody typed, such as one from an LLM. */
export function safeWebsite(input: string | null): string | null {
  if (!input) return null;
  try {
    return cleanWebsite(input);
  } catch (error) {
    if (error instanceof BadInput) return null;
    throw error;
  }
}

export function domainOf(url: string | null | undefined): string | null {
  if (!url) return null;
  return parse(url).domain?.toLowerCase() ?? null;
}

/** Like domainOf, but "shop.vercel.app" keeps its own name, because every project there is a different website. */
export function siteOf(url: string): string | null {
  return parse(url, { allowPrivateDomains: true }).domain?.toLowerCase() ?? null;
}

/** "Stack AI", "StackAI" and "Stack AI, Inc." share one key. */
export function nameKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/['\u2019]s\b/g, '')
    .replace(/[,\s]+(inc|llc|ltd|limited|gmbh|corp|corporation|co|pvt)\.?$/i, '')
    .replace(/[^\p{L}\p{N}]/gu, '');
}

/** Markdown to plain text, so a quote can be compared with what a reader sees. */
export function plain(markdown: string): string {
  return markdown
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\\([\\`*_{}[\]()#+\-.!>|])/g, '$1')
    // Some pages still have HTML tags in their markdown.
    .replace(/<\/?[a-z][^<>]{0,300}>/gi, ' ')
    .replace(/[*`#>|]+|[-=]{3,}/g, ' ')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

/** True only when the quote really is on the page, ignoring case, spacing and markdown. */
export function hasQuote(page: string, quote: string): boolean {
  const wanted = plain(quote).toLowerCase();
  return wanted.length >= 12 && plain(page).toLowerCase().includes(wanted);
}

/** The longest part of an LLM quote that really is on the page. LLMs like to join parts with "...". */
export function realQuote(page: string, quote: string): string | null {
  const parts = [quote, ...quote.split(/\.{3}|\u2026/)].map((part) => part.trim());
  const real = parts.filter((part) => hasQuote(page, part));
  return real.sort((a, b) => b.length - a.length)[0] ?? null;
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Finds a whole name, so "Dub" does not match "Dublin". Returns it as written on the page. */
export function findName(text: string, name: string, matchCase = true): string | null {
  const wanted = plain(name);
  if (wanted.length < 2) return null;
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escape(wanted)}(?![\\p{L}\\p{N}])`, matchCase ? 'u' : 'iu');
  return plain(text).match(pattern)?.[0] ?? null;
}

export function links(markdown: string, base: string): { text: string; url: string }[] {
  const found: { text: string; url: string }[] = [];
  for (const match of markdown.matchAll(/\[((?:!\[[^\]]*\]\([^)]*\)|[^\]])*)\]\(([^)\s]+)[^)]*\)/g)) {
    try {
      const url = new URL(match[2] ?? '', base);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') continue;
      url.hash = '';
      found.push({ text: plain(match[1] ?? ''), url: url.href });
    } catch {
      // Not a usable link.
    }
  }
  return found;
}

/** The sentence around a word, cut to a readable length and still word for word. */
export function sentenceWith(text: string, word: string, maxLength = 240): string | null {
  const page = plain(text);
  const found = findName(page, word, false);
  if (!found) return null;
  const at = page.search(new RegExp(`(?<![\\p{L}\\p{N}])${escape(found)}(?![\\p{L}\\p{N}])`, 'u'));
  const before = page.lastIndexOf('. ', at);
  const after = page.indexOf('. ', at + found.length);
  let start = before === -1 ? 0 : before + 2;
  let end = after === -1 ? page.length : after + 1;
  // Customer pages show: Credal "We scrape 6M pages." The words before the name belong to another company.
  const said = page.slice(at + found.length).match(/^[\s:,-]{0,3}["“][^"“”]+["”]?/)?.[0];
  if (said) [start, end] = [at, at + found.length + said.length];
  if (end - start > maxLength) {
    const wanted = Math.max(start, at - Math.floor(maxLength / 2));
    // Start and stop at spaces, so no word is cut.
    if (wanted > start) start = Math.min(page.indexOf(' ', wanted) + 1, at);
    if (start + maxLength < end) end = Math.max(page.lastIndexOf(' ', start + maxLength), at + found.length);
  }
  return page.slice(start, end).replace(/^[\s\-•·,;:]+/, '').trim();
}

/** The real sentences of a homepage, without menus, buttons and cookie notices. */
export function mainText(markdown: string): string {
  const seen = new Set<string>();
  return markdown
    .split('\n')
    .map(plain)
    .filter((line) => {
      const isSentence = line.length >= 35 && line.split(' ').length >= 6;
      if (!isSentence || /cookie|privacy policy|javascript/i.test(line) || seen.has(line)) return false;
      seen.add(line);
      return true;
    })
    .join(' ');
}

/** Nobody behind these addresses buys anything, and the last ones are only examples in a form. */
const NOT_FOR_FOUNDERS =
  /^(no-?reply|do-?not-?reply|privacy|legal|abuse|security|dpo|gdpr|dmca|copyright|billing|invoices?|jobs|careers|hr|recruiting|unsubscribe|you|your-?name|name|user|example|email|jane\.?doe|john\.?doe)@/;
const SHARED_INBOX = /^(hello|hi|contact|info|sales|team|support|partnerships?|business|founders?|press|office)@/i;

/** "jane@" and "jane.lee@" belong to Jane Lee. */
export function isEmailOf(email: string, name: string | undefined): boolean {
  const first = name?.toLowerCase().split(/\s+/)[0] ?? '';
  return first.length > 1 && email.split('@')[0]?.split(/[._-]/)[0] === first;
}

/** An email address the company shows on its own site: the one of this person, then a shared inbox, then any other. */
export function publicEmail(page: string, domain: string | null, person?: string): string | null {
  if (!domain) return null;
  const found = [...page.matchAll(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi)]
    .map((match) => match[0].toLowerCase())
    .filter((email) => domainOf(email.split('@')[1]) === domain && !NOT_FOR_FOUNDERS.test(email));
  return found.find((email) => isEmailOf(email, person)) ?? found.find((email) => SHARED_INBOX.test(email)) ?? found[0] ?? null;
}

/** Only the parts of a long page that mention one of the words. */
export function around(text: string, words: string[], reach = 350, maxLength = 3500): string {
  const page = plain(text);
  const lower = page.toLowerCase();
  const spans: [number, number][] = [];
  for (const word of words) {
    const wanted = word.toLowerCase();
    if (!wanted) continue;
    for (let at = lower.indexOf(wanted); at !== -1; at = lower.indexOf(wanted, at + wanted.length)) {
      spans.push([Math.max(0, at - reach), Math.min(page.length, at + reach)]);
    }
  }
  spans.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const span of spans) {
    const last = merged.at(-1);
    if (last && span[0] <= last[1]) last[1] = Math.max(last[1], span[1]);
    else merged.push([...span]);
  }
  return merged
    .map(([from, to]) => page.slice(from, to))
    .join(' … ')
    .slice(0, maxLength);
}
