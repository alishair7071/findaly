import type { Web } from '../../services/olostep.js';
import type { FoundCompetitor, Item, SearchPlan, SourceResult } from '../../types.js';
import { around, domainOf, findName, plain } from '../../utils/text.js';
import { threadDate } from '../postDate.js';
import { searchAll } from './shared.js';

/** Source 3: people describing the problem in public. */
export async function publicComplaints(found: FoundCompetitor[], plan: SearchPlan, web: Web): Promise<SourceResult> {
  const rivals = found.slice(0, 2).map(({ competitor }) => competitor.name);
  const year = new Date().getFullYear();
  const queries = [
    rivals[0] ? `${rivals[0]} too expensive looking for alternative ${year}` : plan.problem,
    rivals[1] ? `${rivals[1]} problems switching to alternative ${year}` : `${plan.problem} any recommendations`,
  ];
  const hits = await searchAll(queries, web, { limit: 8, domains: ['reddit.com', 'news.ycombinator.com'] });
  // A thread that never names a competitor is usually about something else.
  const named = hits.filter((hit) => rivals.some((name) => findName(`${hit.title} ${hit.description}`, name, false)));
  const focusWords = rivals.length ? rivals : plan.problem.split(' ').filter((word) => word.length > 5);

  // "Show HN" posts announce the writer's own tool.
  const threads = (rivals.length ? named : hits).filter((hit) => !/^(show|launch) hn/i.test(hit.title));
  const items = await Promise.all(
    threads.slice(0, 10).map(async (hit): Promise<Item | null> => {
      // Olostep opens Reddit only with special approval. Its search already returns the text of the post.
      const page = domainOf(hit.url) === 'reddit.com' ? '' : await web.tryScrape(hit.url);
      if (isOld(hit.url, page)) return null;
      const text = `${plain(hit.title)}. ${plain(hit.description).slice(0, 2000)} ${around(page, focusWords)}`.slice(0, 2500);
      return {
        source: 'complaint',
        url: hit.url,
        title: hit.title,
        text,
        competitor: rivals.find((name) => findName(text, name, false)) ?? null,
        date: threadDate(hit.url, page),
      };
    }),
  );
  return { leads: [], items: items.filter((item) => item !== null) };
}

const YEAR = 365 * 24 * 60 * 60 * 1000;
/** Two Reddit posts with a known date. Post ids only go up, so they give a good guess for every other post. */
const REDDIT_EARLY = { id: parseInt('14gubm3', 36), time: Date.parse('2023-06-23') };
const REDDIT_LATE = { id: parseInt('1pd4kbo', 36), time: Date.parse('2025-12-03') };

/** After a year the problem is probably solved. A post without a known date is kept. */
export function isOld(url: string, page: string, now = Date.now()): boolean {
  let posted = NaN;
  const reddit = url.match(/reddit\.com\/r\/\w+\/comments\/(\w+)/)?.[1];
  if (reddit) {
    const perId = (REDDIT_LATE.time - REDDIT_EARLY.time) / (REDDIT_LATE.id - REDDIT_EARLY.id);
    posted = REDDIT_EARLY.time + (parseInt(reddit, 36) - REDDIT_EARLY.id) * perId;
  }
  // Hacker News shows the full date on older posts.
  const date = page.match(/\[on ([A-Z][a-z]{2})[a-z]* (\d{1,2}), (\d{4})\]/);
  if (date) posted = Date.parse(`${date[1]} ${date[2]}, ${date[3]}`);
  return now - posted > YEAR;
}
