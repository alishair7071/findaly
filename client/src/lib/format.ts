import type { Details, Start, Step } from '../types';

export const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, '');

interface Started {
  website: string | null;
  details?: Details | null;
}

/** What to call a search before Findaly has read the product. */
export const titleOf = ({ website, details }: Started) => details?.name ?? (website ? hostOf(website) : 'your product');

/** The same start again, for a new search. */
export const startOf = ({ website, details }: Started): Start => (details ? { details } : { website: website ?? '' });

export const dayOf = (date: string) => new Date(date).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });

/** How far a running search is, and what it is doing now. */
export function progressOf(steps: Step[]): { percent: number; now: string } {
  const finished = steps.filter((step) => step.status === 'done' || step.status === 'failed').length;
  const running = steps.filter((step) => step.status === 'running');
  const percent = steps.length === 0 ? 0 : Math.round(((finished + running.length * 0.4) / steps.length) * 100);
  return { percent, now: running.at(-1)?.label ?? 'Starting' };
}
