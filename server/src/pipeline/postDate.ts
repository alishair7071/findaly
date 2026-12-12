const DAY = 24 * 60 * 60 * 1000;
const UNIT_DAYS: Record<string, number> = { minute: 0, hour: 0, day: 1, month: 30.4, year: 365 };

/** Days are exact enough for a founder. "2026-12-09" */
const dayOf = (time: unknown): string | null => {
  const date = new Date(typeof time === 'number' || typeof time === 'string' ? time : NaN);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
};

/** The day of a Hacker News post. New posts show "3 months ago" and older ones the full date. */
export function threadDate(url: string, page: string, now = Date.now()): string | null {
  const id = url.match(/news\.ycombinator\.com\/item\?id=(\d+)/)?.[1];
  if (!id) return null;
  // The title of the thread links to the same address, so only a link that reads like a date counts.
  const shown = [...page.matchAll(new RegExp(`\\[(?:on )?([^\\]]+)\\]\\([^)]*item\\?id=${id}\\b`, 'g'))].map((match) => match[1] ?? '');
  const ago = shown.map((text) => text.match(/^(\d+) (minute|hour|day|month|year)s? ago$/)).find(Boolean);
  if (ago) return dayOf(now - Number(ago[1]) * (UNIT_DAYS[ago[2] ?? ''] ?? 0) * DAY);
  // Noon, so that no time zone can move it to the day before.
  const date = shown.map((text) => text.match(/^([A-Z][a-z]{2})[a-z]* (\d{1,2}), (\d{4})$/)).find(Boolean);
  return date ? dayOf(Date.parse(`${date[1]} ${date[2]}, ${date[3]} 12:00 UTC`)) : null;
}

/**
 * Job pages do not show when they were posted, but the job boards publish it in a free public feed.
 * This is the only request in Findaly that does not go through Olostep. A missing date never stops a search.
 */
export async function jobDate(jobUrl: string): Promise<string | null> {
  const { hostname, pathname } = new URL(jobUrl);
  const [company, ...rest] = pathname.split('/').filter(Boolean);
  const id = rest.find((part) => part !== 'jobs');
  if (!company || !id) return null;
  try {
    if (hostname === 'jobs.ashbyhq.com') {
      const board = await getJson(`https://api.ashbyhq.com/posting-api/job-board/${company}`);
      return dayOf(board?.jobs?.find((job: { id?: string }) => job.id === id)?.publishedAt);
    }
    if (hostname === 'jobs.lever.co') {
      return dayOf((await getJson(`https://api.lever.co/v0/postings/${company}/${id}`))?.createdAt);
    }
    return dayOf((await getJson(`https://boards-api.greenhouse.io/v1/boards/${company}/jobs/${id}`))?.first_published);
  } catch {
    return null;
  }
}

async function getJson(url: string): Promise<any> {
  const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
  return response.ok ? await response.json() : null;
}
