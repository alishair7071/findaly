import type { z } from 'zod';
import type { LlmUsage } from '../types.js';
import { ask, providers, type Provider } from './llm.js';

/** LLMs that take this much text have room for several calls at once. */
export const isLarge = (list: Provider[]) => (list[0]?.maxChars ?? 0) >= 50_000;

interface PartsRequest<Item, Answer> {
  schema: z.ZodType<Answer>;
  items: Item[];
  /** `index` starts at 0 in every call. */
  format: (item: Item, index: number) => string;
  intro: string;
  usage: LlmUsage;
  /** Which LLMs to try, in order. */
  list?: Provider[];
  maxCalls?: number;
  maxItems?: number;
}

interface PartsResult<Item, Answer> {
  parts: { batch: Item[]; answer: Answer }[];
  unread: number;
}

/**
 * Asks about a long list in as few calls as possible. With a large LLM the calls run side by side.
 * Small free plans would hit their limit that way, so with them the calls run one after another.
 */
export async function askInParts<Item, Answer>(
  request: PartsRequest<Item, Answer>,
): Promise<PartsResult<Item, Answer>> {
  const { items, maxItems = Infinity, list = providers } = request;
  if (!isLarge(list) || items.length <= maxItems) return askInTurn(request);

  const groups: Item[][] = [];
  for (let i = 0; i < items.length; i += maxItems) groups.push(items.slice(i, i + maxItems));
  const results = await Promise.allSettled(groups.map((group) => askInTurn({ ...request, items: group, maxCalls: 3 })));
  const worked = results.filter((result) => result.status === 'fulfilled').map((result) => result.value);
  if (worked.length === 0) throw (results[0] as PromiseRejectedResult).reason;
  const parts = worked.flatMap((result) => result.parts);
  return { parts, unread: items.length - parts.reduce((sum, part) => sum + part.batch.length, 0) };
}

/** If a later call fails, the earlier answers are kept and the rest counts as unread. */
async function askInTurn<Item, Answer>(request: PartsRequest<Item, Answer>): Promise<PartsResult<Item, Answer>> {
  const { schema, format, intro, usage, list = providers, maxCalls = 8, maxItems = Infinity } = request;
  const parts: { batch: Item[]; answer: Answer }[] = [];
  let waiting = request.items;
  while (parts.length < maxCalls && waiting.length > 0) {
    let batch: Item[] = [];
    const prompt = (maxChars: number) => {
      batch = fit(waiting, maxChars - intro.length - 1000, format).slice(0, maxItems);
      return intro + batch.map(format).join('\n\n');
    };
    try {
      const answer = await ask(schema, prompt, usage, list);
      parts.push({ batch, answer });
      waiting = waiting.slice(batch.length);
    } catch (error) {
      if (parts.length === 0) throw error;
      break;
    }
  }
  return { parts, unread: waiting.length };
}

/** As many items as fit, and always at least one. */
export function fit<Item>(items: Item[], maxChars: number, format: (item: Item, index: number) => string): Item[] {
  let used = 0;
  const end = items.findIndex((item, index) => (used += format(item, index).length + 2) > maxChars);
  return end === -1 ? items : items.slice(0, Math.max(1, end));
}
