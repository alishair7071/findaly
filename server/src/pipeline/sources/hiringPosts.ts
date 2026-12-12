import type { Web } from '../../services/olostep.js';
import type { FoundCompetitor, Lead, SearchHit, SearchPlan, SourceResult } from '../../types.js';
import { findName, links, mainText, nameKey, sentenceWith } from '../../utils/text.js';
import { websiteOnPage } from '../extractLeads.js';
import { jobDate } from '../postDate.js';
import { searchAll } from './shared.js';

const JOB_SITES = ['jobs.ashbyhq.com', 'boards.greenhouse.io', 'job-boards.greenhouse.io', 'jobs.lever.co'];

/** Source 2: companies hiring for this work. The company name comes from the job link, not from an LLM. */
export async function hiringPosts(found: FoundCompetitor[], plan: SearchPlan, web: Web): Promise<SourceResult> {
  if (!plan.hiringTerm.trim()) return { leads: [], items: [] };
  const rivals = found.map(({ competitor }) => competitor.name);
  const queries = [plan.jobQuery];
  if (rivals.length) queries.unshift(`job post requiring experience with ${rivals.slice(0, 3).join(' or ')}`);
  const hits = await searchAll(queries, web, { limit: 12, domains: JOB_SITES });

  const posts = hits.flatMap((hit) => {
    const company = companyFromJob(hit);
    const isRival = rivals.some((rival) => nameKey(rival) === nameKey(company ?? ''));
    return company && !isRival ? [{ hit, company }] : [];
  });

  const leads = await Promise.all(
    posts.slice(0, 12).map(async ({ hit, company }): Promise<Lead | null> => {
      const [read, date] = await Promise.all([web.tryScrape(hit.url), jobDate(hit.url)]);
      const page = read || `${hit.title}. ${hit.description}`;
      const rival = rivals.find((name) => findName(page, name)) ?? null;
      const quote = sentenceWith(page, rival ?? plan.hiringTerm);
      if (!quote || quote.length < 12) return null;
      return {
        kind: 'company',
        name: company,
        website: websiteOnPage({ url: hit.url, links: links(page, hit.url) }, company),
        websiteGuess: null,
        about: aboutCompany(page, company),
        proof: { source: 'hiring', url: hit.url, quote, competitor: rival, date },
      };
    }),
  );
  return { leads: leads.filter((lead) => lead !== null), items: [] };
}

/** The first sentences of a job post that name the company usually say what it does. */
function aboutCompany(page: string, company: string): string | undefined {
  const sentences = mainText(page).split(/(?<=[.!?])\s+/);
  return sentences.filter((sentence) => findName(sentence, company, false)).slice(0, 2).join(' ').slice(0, 350) || undefined;
}

export function companyFromJob(hit: SearchHit): string | null {
  const url = new URL(hit.url);
  if (!JOB_SITES.includes(url.hostname)) return null;
  const slug = decodeURIComponent(url.pathname.split('/')[1] ?? '');
  if (!slug || slug === 'embed') return null;
  // Use the title's spelling only when it is the same company as the link.
  const titled = hit.title
    .split(/\s[@|–-]\s|\sat\s/)
    .map((part) => part.trim())
    .find((part) => nameKey(part) === nameKey(slug));
  if (titled) return titled;
  return slug
    .split(/[-_\s]+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}
