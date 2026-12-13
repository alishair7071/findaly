import { describe, expect, it } from 'vitest';
import { checkLead, websiteOnPage, takeTurns, withoutJoinedNames } from '../src/pipeline/extractLeads.js';
import { pickWebsites, typedAddress } from '../src/pipeline/findWebsite.js';
import { rankByMentions } from '../src/pipeline/findCompetitors.js';
import { mergeLeads, rank, withoutRemovedCompetitors } from '../src/pipeline/mergeLeads.js';
import { namesInLinks } from '../src/pipeline/sources/competitorCustomers.js';
import { companyFromJob } from '../src/pipeline/sources/hiringPosts.js';
import { judge, likelyWebsites } from '../src/pipeline/researchCustomers.js';
import { fit } from '../src/services/askInParts.js';
import { findProblem } from '../src/pipeline/writeMessage.js';
import { addDetails, emailInHits, linkedinInHits, personLinkedin, phoneOn } from '../src/pipeline/contactDetails.js';
import { checkContact, contactPages, realWebsite } from '../src/pipeline/findContacts.js';
import { threadDate } from '../src/pipeline/postDate.js';
import { isOld } from '../src/pipeline/sources/publicComplaints.js';
import type { Competitor, Item, Lead, Product, Source } from '../src/types.js';
import { cleanWebsite, findName, hasQuote, mainText, nameKey, plain, publicEmail, sentenceWith } from '../src/utils/text.js';

const product: Product = {
  name: 'Olostep',
  website: 'https://www.olostep.com',
  summary: 'Web data API.',
  category: 'web scraping API',
  customerTypes: [],
  existingCustomers: ['Gumloop'],
};
const competitor = (name: string, website: string): Competitor => ({
  id: name,
  name,
  website,
  description: '',
  sourceUrl: null,
  removed: false,
});
const lead = (name: string, source: Source, extra: Partial<Lead> = {}, rival: string | null = null): Lead => ({
  kind: 'company',
  name,
  website: null,
  websiteGuess: null,
  proof: { source, url: `https://proof.com/${source}/${name}`, quote: 'a real quote here', competitor: rival },
  ...extra,
});

describe('cleanWebsite', () => {
  it('keeps only the site address', () => {
    expect(cleanWebsite(' Olostep.com/pricing?x=1 ')).toBe('https://olostep.com');
  });
  it.each(['localhost', 'http://127.0.0.1', 'http://169.254.169.254/x', 'hello', 'http://a.internal', 'https://u:p@a.com'])(
    'refuses %s',
    (input) => expect(() => cleanWebsite(input)).toThrow(),
  );
});

describe('quotes and names', () => {
  it('accepts a real quote despite markdown, case and curly quotes', () => {
    expect(hasQuote('We **pay** [Firecrawl](https://x.com) $190 — it’s a lot', "we pay Firecrawl $190 - it's a lot")).toBe(true);
  });
  it('refuses an invented or tiny quote', () => {
    expect(hasQuote('We like Firecrawl very much', 'We hate Firecrawl very much')).toBe(false);
    expect(hasQuote('We like it', 'We like')).toBe(false);
  });
  it('does not match part of a word or an ordinary word', () => {
    expect(findName('Moving to Dublin', 'Dub')).toBeNull();
    expect(findName('in constant use', 'Constant')).toBeNull();
    expect(findName('Built by C++ (beta) fans', 'C++ (beta)')).toBe('C++ (beta)');
  });
  it('gives spelling variants one key', () => {
    expect(nameKey('Stack AI, Inc.')).toBe(nameKey('StackAI'));
    expect(nameKey("Stanford's AI Playground")).toBe(nameKey('Stanford AI Playground'));
  });
  it('cuts a long sentence at spaces and keeps it word for word', () => {
    const page = `${'lorem ipsum '.repeat(60)}we use Firecrawl daily ${'dolor sit '.repeat(60)}`;
    const quote = sentenceWith(page, 'Firecrawl', 100)!;
    expect(quote).toContain('Firecrawl');
    expect(quote.length).toBeLessThanOrEqual(100);
    expect(hasQuote(page, quote)).toBe(true);
  });
});

describe('reading sources without an LLM', () => {
  it('takes the company from a job link', () => {
    const hit = (url: string, title: string) => ({ url, title, description: '' });
    expect(companyFromJob(hit('https://jobs.ashbyhq.com/reo-dev/123', 'GTM Engineer @ Reo.Dev'))).toBe('Reo.Dev');
    expect(companyFromJob(hit('https://jobs.lever.co/acme-labs/1', 'Engineer'))).toBe('Acme Labs');
    expect(companyFromJob(hit('https://example.com/jobs', 'Engineer'))).toBeNull();
  });
  it('takes customers from customer links, but not ordinary words', () => {
    const page =
      'See how Zapier builds agents with fresh data. [Read](/customers/zapier) Other stories by industry. [All](/customers/industry)';
    expect(namesInLinks(page, 'https://www.firecrawl.dev/customers', 'Firecrawl').map((found) => found.name)).toEqual(['Zapier']);
  });
});

it('orders competitors by how many results name them and corrects a wrong website', () => {
  const hits = [
    { url: 'https://a.com/1', title: 'Best tools', description: 'Firecrawl and Apify. See https://www.firecrawl.dev/pricing' },
    { url: 'https://b.com/2', title: 'Firecrawl review', description: '' },
  ];
  const option = (name: string, website: string) => ({ name, website, description: '' });
  const ranked = rankByMentions([option('Other', 'other.com'), option('Apify', 'apify.com'), option('Firecrawl', 'firecrawl.com')], hits);
  expect(ranked.map((r) => [r.name, r.website, r.sourceUrl])).toEqual([
    ['Firecrawl', 'https://firecrawl.dev', 'https://a.com/1'],
    ['Apify', 'https://apify.com', 'https://a.com/1'],
    ['Other', 'https://other.com', null],
  ]);
});

describe('checkLead', () => {
  const item: Item = {
    source: 'competitor_customer',
    url: 'https://firecrawl.dev/customers',
    title: 'Customers',
    text: 'Zapier uses Firecrawl to power its chatbots.',
    competitor: 'Firecrawl',
  };
  const answer = { item: 1, kind: 'company' as const, name: 'Zapier', website: 'zapier.com', quote: 'Zapier uses Firecrawl to power' };

  it('keeps a proven lead and marks an unseen website as a guess', () => {
    expect(checkLead(answer, [item])).toMatchObject({ name: 'Zapier', website: null, websiteGuess: 'https://zapier.com' });
  });
  it('drops invented quotes, names and item numbers', () => {
    const web = { ...item, source: 'web' as const };
    expect(checkLead({ ...answer, quote: 'Zapier loves Firecrawl so much' }, [web])).toBeNull();
    expect(checkLead({ ...answer, name: 'Notion' }, [item])).toBeNull();
    expect(checkLead({ ...answer, name: 'Notion', item: 9 }, [item])).toBeNull();
  });
  it('finds the right item when the LLM gives a wrong number', () => {
    const other = { ...item, url: 'https://other.com', text: 'Nothing useful here.' };
    expect(checkLead({ ...answer, item: 2 }, [item, other])?.proof.url).toBe(item.url);
  });
});

it('removes two company names read as one', () => {
  const names = ['Ada', '11x', 'Ada 11x', 'Stack AI'].map((name) => lead(name, 'competitor_customer'));
  expect(withoutJoinedNames(names).map((found) => found.name)).toEqual(['Ada', '11x', 'Stack AI']);
});

it('replaces an invented quote on a customer page with the real passage', () => {
  const page: Item = { source: 'competitor_customer', url: 'https://a.com', title: '', text: 'Trusted by Zapier and Canva.', competitor: 'A' };
  const found = checkLead({ item: 1, kind: 'company', name: 'Canva', website: null, quote: 'Trusted by Zapier' }, [page]);
  expect(found?.proof.quote).toBe('Trusted by Zapier and Canva.');
});

it('keeps an unnamed person with a real complaint, and joins them only inside one thread', () => {
  const thread = (id: string): Item => ({
    source: 'complaint', url: `https://www.reddit.com/r/x/${id}`, title: '', text: 'Looking for a cheaper option than Apify please', competitor: 'Apify',
  });
  const answer = { item: 1, kind: 'person' as const, name: 'hidden_user', website: null, quote: 'Looking for a cheaper option ... please' };
  const people = ['1', '1', '2'].map((id) => checkLead(answer, [thread(id)])!);
  expect(people[0]).toMatchObject({ name: 'Someone in r/x', proof: { quote: 'Looking for a cheaper option' } });
  expect(mergeLeads(people, product, [])).toHaveLength(2);
});

describe('batches', () => {
  const item = (source: Source, text: string): Item => ({ source, url: '', title: '', text, competitor: null });
  it('mixes sources and always takes at least one item', () => {
    const mixed = takeTurns([item('web', 'a'), item('web', 'b'), item('complaint', 'c')]);
    expect(mixed.map((i) => i.text)).toEqual(['a', 'c', 'b']);
    expect(fit([item('web', 'x'.repeat(500)), item('web', 'y')], 100, (i) => i.text)).toHaveLength(1);
    expect(takeTurns([])).toEqual([]);
  });
});

describe('mergeLeads', () => {
  const rivals = [competitor('Firecrawl', 'https://firecrawl.dev'), competitor('Apify', 'https://apify.com')];

  it('joins repeats and ranks two sources above one', () => {
    const list = mergeLeads(
      [lead('Dub', 'hiring'), lead('Stack AI', 'competitor_customer', {}, 'Firecrawl'), lead('StackAI', 'web')],
      product,
      rivals,
    );
    expect(list.map((c) => [c.name, c.rank, c.score])).toEqual([
      ['Stack AI', null, 40],
      ['Dub', null, 20],
    ]);
    // Only checked customers get a place.
    list[1]!.status = 'kept';
    expect(rank(list).map((c) => [c.name, c.rank])).toEqual([
      ['Dub', 1],
      ['Stack AI', null],
    ]);
  });
  it('rejects own company, existing customers and competitors with a reason', () => {
    const list = mergeLeads(
      [lead('Olostep', 'web'), lead('Gumloop', 'web'), lead('Apify', 'hiring'), lead('Crawl', 'web', { website: 'https://firecrawl.dev' })],
      product,
      rivals,
    );
    expect(list.every((c) => c.status === 'rejected' && c.rejectReason && c.rank === null)).toBe(true);
  });
  it('drops evidence from a removed competitor and keeps the rest', () => {
    const list = mergeLeads(
      [lead('Zapier', 'competitor_customer', {}, 'Firecrawl'), lead('Dub', 'competitor_customer', {}, 'Firecrawl'), lead('Dub', 'web')],
      product,
      rivals,
    );
    const after = withoutRemovedCompetitors(list, [{ ...rivals[0]!, removed: true }]);
    expect(after.map((c) => [c.name, c.sources])).toEqual([['Dub', ['web']]]);
    expect(list).toHaveLength(2);
  });
});

describe('judge', () => {
  const text = 'We track hotel rates in 72 countries every day.';
  const answer = { number: 1, sameCompany: true, what: 'Hotel rates', why: 'Needs prices', quote: 'hotel rates in 72 countries', fit: 8, problem: null };
  const check = (source: Source, page: object, changes: object) => {
    const customer = mergeLeads([lead('Fornova', source)], product, [])[0]!;
    judge({ customer, website: 'https://fornova.com', text, email: 'hello@fornova.com', ...page }, { ...answer, ...changes });
    return customer;
  };
  it('keeps a good fit with a real quote from its own website', () => {
    expect(check('web', {}, {})).toMatchObject({
      status: 'kept', website: 'https://fornova.com', research: { quote: 'hotel rates in 72 countries', email: 'hello@fornova.com' },
    });
  });
  it('rejects a weak fit, and a web lead without real proof', () => {
    expect(check('hiring', {}, { fit: 3, problem: 'No need' })).toMatchObject({ status: 'rejected', rejectReason: 'No need' });
    expect(check('web', {}, { quote: 'We desperately need scraping' }).status).toBe('rejected');
    // The test proof is at proof.com. When that is its own website, the proof already is its own words.
    expect(check('web', { website: 'https://proof.com' }, { quote: null }).status).toBe('kept');
  });
  it('does not accept shop lines as proof', () => {
    const line = 'Sign up to be notified first of new drops';
    expect(check('web', { text: line }, { quote: line })).toMatchObject({ status: 'rejected', research: { quote: null } });
  });
  it('never shows a website or email that belongs to another company', () => {
    expect(check('hiring', {}, { sameCompany: false })).toMatchObject({ status: 'kept', website: null, research: { quote: null, email: null } });
  });
});

it('finds an email only when the company publishes it on its own domain', () => {
  const page = 'jane@acme.com info@other.com noreply@acme.com [Mail](mailto:hello@acme.com)';
  expect(publicEmail(page, 'acme.com')).toBe('hello@acme.com');
  expect(publicEmail('info@other.com', 'acme.com')).toBeNull();
});

it('reads the sentences of a homepage, not its menus', () => {
  const page = '[Home](/)\n\nPricing\n\nWe help hotels set the right price every single day.\n\nWe use cookies to make this site better for you.';
  expect(mainText(page)).toBe('We help hotels set the right price every single day.');
});

it('skips threads older than a year', () => {
  const now = Date.parse('Dec 12, 2026');
  expect(isOld('https://news.ycombinator.com/item?id=1', '[mf](user?id=mf) [on Sept 25, 2025](item?id=1)', now)).toBe(true);
  expect(isOld('https://news.ycombinator.com/item?id=1', '[mf](user?id=mf) [on Feb 2, 2026](item?id=1)', now)).toBe(false);
  expect(isOld('https://news.ycombinator.com/item?id=1', '[mf](user?id=mf) [4 months ago](item?id=1)', now)).toBe(false);
  expect(isOld('https://www.reddit.com/r/SaaS/comments/1dyh1in/x/', '', now)).toBe(true);
  expect(isOld('https://www.reddit.com/r/LocalLLaMA/comments/1jw4yqv/x/', '', now)).toBe(true);
  expect(isOld('https://www.reddit.com/r/aiagents/comments/1txpo28/x/', '', now)).toBe(false);
});

it('reads the day of a Hacker News post, and not of a reply', () => {
  const now = Date.parse('2026-12-13T12:00:00Z');
  const url = 'https://news.ycombinator.com/item?id=12';
  expect(threadDate(url, '[Ask HN: help](item?id=12) [ann](user?id=ann) [3 days ago](item?id=12) [1 hour ago](item?id=13)', now)).toBe('2026-12-10');
  expect(threadDate(url, '[ann](user?id=ann) [on Feb 2, 2026](item?id=12)', now)).toBe('2026-02-02');
  expect(threadDate(url, '[1 hour ago](item?id=123)', now)).toBeNull();
  expect(threadDate('https://www.reddit.com/r/SaaS/comments/1dyh1in/x/', '[3 days ago](item?id=12)', now)).toBeNull();
});

describe('contacts', () => {
  const page = { url: 'https://acme.com/about', text: 'Our team Jane Lee Co-founder & CTO Omar Khan Head of Data. ' + 'x '.repeat(150) + 'Investor Sam Poe' };
  it('keeps a person only when the name and the role stand together on the page', () => {
    expect(checkContact([page], 'Jane Lee', 'Co-founder & CTO')).toEqual({ name: 'Jane Lee', role: 'Co-founder & CTO', url: page.url });
    expect(checkContact([page], 'Sam Poe', 'Head of Data')).toBeNull();
    expect(checkContact([page], 'Invented Person', 'CEO')).toBeNull();
    expect(checkContact([page], 'Jane', 'Co-founder & CTO')).toBeNull();
  });
  it('reads names in capitals and roles in the plural', () => {
    const others = { url: 'https://b.com/team', text: 'DAN ELITZER / CO-FOUNDER. Started by co-founders Tamas Kadar and Bence J.' };
    expect(checkContact([others], 'DAN ELITZER', 'Co-Founder')).toMatchObject({ name: 'Dan Elitzer' });
    expect(checkContact([others], 'Tamas Kadar', 'co-founder')).toMatchObject({ name: 'Tamas Kadar' });
  });
  it('follows a short address to the one the company really uses', () => {
    const home = '[a](https://www.retellai.com/a) [b](https://www.retellai.com/b) [c](https://docs.retellai.com/) [d](/d) [e](https://other.com/)';
    expect(realWebsite(home, 'https://retell.com', 'Retell')).toBe('https://retellai.com');
    expect(realWebsite('[e](https://other.com/) [d](/d)', 'https://retell.com', 'Retell')).toBe('https://retell.com');
  });
  it('finds the team and contact pages of the same website only', () => {
    const home = '[Us](/about) [Blog](/blog/about-us-now) [Talk](https://www.acme.com/contact) [Other](https://other.com/team)';
    expect(contactPages(home, 'https://acme.com')).toEqual({ team: 'https://acme.com/about', contact: 'https://www.acme.com/contact', info: [] });
  });
  it('collects only details that belong to the company', () => {
    const research = { what: '', why: '', quote: null, email: null, contact: { name: 'Jane Lee', role: 'CEO', url: '' } };
    const markdown =
      '[Email us](mailto:hello@acme.com) [Call](tel:+1-555-010-9999) [in](https://www.linkedin.com/company/acme-inc/) ' +
      '[client](https://www.linkedin.com/company/globex) [x](https://twitter.com/globex) [x](https://x.com/acmehq) [Jane](https://linkedin.com/in/janelee-9)';
    addDetails(research, [{ url: 'https://acme.com/contact', markdown }], 'https://acme.com', 'Acme');
    expect(research).toMatchObject({
      email: 'hello@acme.com', emailUrl: 'https://acme.com/contact', phone: '+1-555-010-9999',
      linkedin: 'https://www.linkedin.com/company/acme-inc', x: 'https://x.com/acmehq',
      contact: { linkedin: 'https://www.linkedin.com/in/janelee-9' },
    });
    expect(phoneOn('Order 5550109999')).toBeNull();
    expect(personLinkedin(['https://linkedin.com/in/sam-poe'], 'Jane Lee')).toBeNull();
  });
  it('never takes an email from a database that guesses, or from another company', () => {
    const hit = (url: string, markdown: string) => ({ url, markdown });
    expect(emailInHits([hit('https://rocketreach.co/jane', 'jane@acme.com')], 'https://acme.com')).toBeNull();
    expect(emailInHits([hit('https://news.com/a', 'jane@other.com')], 'https://acme.com')).toBeNull();
    expect(emailInHits([hit('https://news.com/a', 'info@acme.com'), hit('https://b.com/', 'Write to jane@acme.com')], 'https://acme.com', 'Jane Lee'))
      .toEqual({ email: 'jane@acme.com', url: 'https://b.com/' });
    expect(linkedinInHits([hit('https://www.linkedin.com/in/ai-x', 'Jane Lee | LinkedIn. CEO at Acme')], 'Jane Lee', 'Acme')).toBe('https://www.linkedin.com/in/ai-x');
    expect(linkedinInHits([hit('https://www.linkedin.com/in/ai-x', 'Jane Lee | LinkedIn. Nurse')], 'Jane Lee', 'Acme')).toBeNull();
  });
  it('prefers the published address of that person', () => {
    expect(publicEmail('hello@acme.com jane@acme.com', 'acme.com', 'Jane Lee')).toBe('jane@acme.com');
    expect(publicEmail('hello@acme.com', 'acme.com', 'Jane Lee')).toBe('hello@acme.com');
  });
});

it('refuses messages with invented numbers or empty placeholders', () => {
  const facts = 'They track hotel rates in 72 countries.';
  expect(findProblem('You track rates in 72 countries.', facts)).toBeNull();
  expect(findProblem('We save you 40% of the cost.', facts)).toContain('40');
  expect(findProblem('Hi [Name], you track rates.', facts)).toContain('[Name]');
});

it('keeps HTML tags out of quotes', () => {
  expect(plain('Partner<h3 class="a">How Thoughtly grew</h3> with AI')).toBe('Partner How Thoughtly grew with AI');
  expect(plain('Teams with < 50 people and > 10 calls')).toContain('Teams with < 50 people');
});

it('tells a website address from a product name', () => {
  expect(typedAddress(' Cal.com ')).toBe('https://cal.com');
  expect(typedAddress('slack')).toBeNull();
  expect(typedAddress('Node.js')).toBeNull();
  expect(typedAddress('Stack AI')).toBeNull();
  expect(() => typedAddress('http://localhost')).toThrow();
});

it('offers only websites that can belong to the name', () => {
  const hit = (url: string, title: string) => ({ url, title, description: '' });
  const options = pickWebsites('Slack', [
    hit('https://en.wikipedia.org/wiki/Slack', 'Slack'),
    hit('https://news.com/slack-review', 'Slack review'),
    hit('https://slack.com/help/start', 'Help'),
    hit('https://slack.com/', 'Slack: where work happens'),
    hit('https://getslack.vercel.app/', 'Another one'),
  ]);
  expect(options.map((option) => option.website)).toEqual(['https://slack.com', 'https://getslack.vercel.app']);
  expect(options[0]?.title).toBe('Slack: where work happens');
  expect(pickWebsites('LinkedIn', [hit('https://www.linkedin.com/', 'LinkedIn')])).toHaveLength(1);
});

it('finds the website of a company on the page that names it', () => {
  const list = {
    source: 'web' as const, url: 'https://lists.com/top', title: '', text: '', competitor: null,
    links: [
      { text: 'Pylon', url: 'https://lists.com/company/pylon' },
      { text: 'Pylon', url: 'https://www.linkedin.com/company/pylon' },
      { text: 'Pylon', url: 'https://usepylon.com/home' },
      { text: 'Visit', url: 'https://sybill.ai/' },
    ],
  };
  expect(websiteOnPage(list, 'Pylon')).toBe('https://usepylon.com');
  expect(websiteOnPage(list, 'Sybill')).toBe('https://sybill.ai');
  expect(websiteOnPage(list, 'Ergo')).toBeNull();
  expect(websiteOnPage({ ...list, url: 'https://kolmena.ai/blog' }, 'Kolmena')).toBe('https://kolmena.ai');
});

it('tries the addresses a company most likely has', () => {
  expect(likelyWebsites('Reo-dev')).toEqual(['https://reo.dev', 'https://reodev.com', 'https://reodev.ai']);
  expect(likelyWebsites('Answer HQ')).toEqual(['https://answerhq.com', 'https://answerhq.ai']);
});

it("starts at the name when the company's own words follow it", () => {
  const page = 'pages in minutes." Ann Lee CTO, Botpress Credal "We scrape 6M URLs. It just works." Jack Fischer CTO, Credal';
  expect(sentenceWith(page, 'Credal')).toBe('Credal "We scrape 6M URLs. It just works."');
});
