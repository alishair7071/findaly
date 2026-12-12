import type { Web } from '../../services/olostep.js';
import type { SearchHit, SourceResult } from '../../types.js';

/** Runs searches together. Fails only when every one of them failed. */
export async function searchAll(
  queries: string[],
  web: Web,
  options: { limit: number; domains?: string[] },
): Promise<SearchHit[]> {
  const results = await Promise.allSettled(queries.map((query) => web.search(query, options)));
  const failed = results.find((result) => result.status === 'rejected');
  if (failed && results.every((result) => result.status === 'rejected')) throw failed.reason;
  // Take turns, so the first search does not use up all the places.
  const lists = results.map((result) => (result.status === 'fulfilled' ? result.value : []));
  const unique = new Map<string, SearchHit>();
  for (let i = 0; i < Math.max(...lists.map((list) => list.length)); i++) {
    for (const list of lists) {
      const hit = list[i];
      if (hit && URL.canParse(hit.url) && !unique.has(hit.url)) unique.set(hit.url, hit);
    }
  }
  return [...unique.values()];
}

export function joinResults(results: SourceResult[]): SourceResult {
  return { leads: results.flatMap((r) => r.leads), items: results.flatMap((r) => r.items) };
}
