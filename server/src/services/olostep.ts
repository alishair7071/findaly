import Olostep from 'olostep';
import { env } from '../config/env.js';
import type { SearchHit, WebUsage } from '../types.js';
import { readCache, writeCache } from '../utils/devCache.js';

export const SEARCH_CREDITS = 15;
const SCRAPE_CREDITS = 1;
const SLOW_PAGE = 20_000;

let shared: Olostep | undefined;
const client = () => (shared ??= new Olostep({ apiKey: env.olostepKey, timeoutMs: 60_000 }));

async function cached<T>(key: string, load: () => Promise<T>): Promise<{ value: T; fresh: boolean }> {
  const saved = await readCache<T>(key);
  if (saved !== undefined) return { value: saved, fresh: false };
  const value = await load();
  await writeCache(key, value);
  return { value, fresh: true };
}

/** All web access for one search run. Counts credits and stops at the limit. */
export class Web {
  readonly usage: WebUsage = { credits: 0, searches: 0, scrapes: 0 };

  constructor(private readonly maxCredits = env.maxCreditsPerSearch) {}

  /** Credits this search may still spend. */
  get left(): number {
    return this.maxCredits - this.usage.credits;
  }

  async search(query: string, options: { limit?: number; domains?: string[] } = {}): Promise<SearchHit[]> {
    const request = { query, limit: options.limit ?? 10, includeDomains: options.domains };
    const refund = this.reserve(SEARCH_CREDITS);
    try {
      const { value, fresh } = await cached(`search:${JSON.stringify(request)}`, async () => {
        const found = await client().searches.create({
          query: request.query,
          limit: request.limit,
          ...(request.includeDomains ? { includeDomains: request.includeDomains } : {}),
        });
        return found.links.map((link) => ({
          url: link.url,
          title: link.title ?? '',
          description: link.description ?? '',
        }));
      });
      if (fresh) this.usage.searches += 1;
      else refund();
      return value;
    } catch (error) {
      refund();
      throw error;
    }
  }

  /** Returns the page as markdown, or an empty string when the page has no text. */
  async scrape(url: string): Promise<string> {
    const refund = this.reserve(SCRAPE_CREDITS);
    try {
      const { value, fresh } = await cached(`scrape:${url}`, async () => {
        const page = await client().scrapes.create({ url, formats: ['markdown'] });
        if (page.markdown_content) return page.markdown_content;
        if (!page.markdown_hosted_url) return '';
        const response = await fetch(page.markdown_hosted_url, { signal: AbortSignal.timeout(20_000) });
        return response.ok ? await response.text() : '';
      });
      if (fresh) this.usage.scrapes += 1;
      else refund();
      return value;
    } catch (error) {
      refund();
      throw error;
    }
  }

  /** Like scrape, but a page that is broken or slow costs only itself and never holds up the search. */
  async tryScrape(url: string, patience = SLOW_PAGE): Promise<string> {
    let timer: NodeJS.Timeout | undefined;
    try {
      return await Promise.race([
        this.scrape(url),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('It took too long.')), patience);
        }),
      ]);
    } catch (error) {
      console.warn(`Could not read ${url}: ${(error as Error).message.split('\n')[0]}`);
      return '';
    } finally {
      clearTimeout(timer);
    }
  }

  /** Counts credits before the request, so parallel requests cannot pass the limit together. */
  private reserve(credits: number): () => void {
    if (this.usage.credits + credits > this.maxCredits) {
      throw new Error(`This search reached its limit of ${this.maxCredits} Olostep credits.`);
    }
    this.usage.credits += credits;
    return () => {
      this.usage.credits -= credits;
    };
  }
}
