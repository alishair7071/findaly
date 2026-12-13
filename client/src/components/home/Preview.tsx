import { ArrowRight, AtSign, ExternalLink, Mail, User } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { EXAMPLE } from '../../lib/example';
import { Link } from '../../lib/navigation';

const LIST = [
  ['Credal', 'Uses Firecrawl'],
  ['Supermemory', 'Uses Context.dev'],
  ['SiteGPT', 'Uses Context.dev'],
  ['Nascent', 'Hiring now'],
  ['pipboyguy', 'Wrote on news.ycombinator.com'],
  ['Jottler', 'What it does fits'],
] as const;

const GROUPS = [
  ['Use your competitors', 9, 'They already pay for a product like yours.'],
  ['Hiring for this work', 3, 'They spend money on the problem now.'],
  ['Asked in public', 3, 'They say the problem in their own words.'],
  ['Found on the web', 8, 'What they do needs what you sell.'],
] as const;

const VIEWS: { tab: string; text: string; show: () => ReactNode }[] = [
  { tab: 'Customers', text: 'Every company in the list shows a real sign that it needs the product.', show: Groups },
  { tab: 'Proof', text: 'You see the exact words, and the page they come from.', show: Proof },
  { tab: 'Contact', text: 'You see who to write to. Emails are published ones, never guessed.', show: Contact },
  { tab: 'Message', text: 'One click writes the message from the proof. You check it and send it.', show: Letter },
];

/** How long one view stays before the next one comes. */
const STAY = 5000;

/** The app at work, with the real example. It moves through the views once, until the visitor takes over. */
export function Preview() {
  const [view, setView] = useState(0);
  const [isTouched, setIsTouched] = useState(false);

  useEffect(() => {
    if (isTouched || view === VIEWS.length - 1 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setTimeout(() => setView(view + 1), STAY);
    return () => clearTimeout(timer);
  }, [view, isTouched]);

  return (
    <section
      className="on-dark ruled overflow-hidden rounded-3xl bg-brand px-3 pt-6 sm:px-10 sm:pt-9"
      onPointerEnter={() => setIsTouched(true)}
      onFocus={() => setIsTouched(true)}
    >
      <h2 className="sr-only">See the app</h2>
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 max-sm:px-1">
        <div role="group" aria-label="Part of the app" className="flex gap-1 rounded-2xl bg-brand-dark p-1 max-sm:w-full">
          {VIEWS.map(({ tab }, index) => (
            <button
              key={tab}
              type="button"
              aria-pressed={index === view}
              onClick={() => setView(index)}
              className={`min-h-11 rounded-xl px-2 font-semibold transition-colors max-sm:flex-auto max-sm:text-sm sm:px-5 ${
                index === view ? 'bg-mark text-ink' : 'text-white/85 hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
        <p className="min-h-12 max-w-sm flex-1 basis-72 content-center text-white">{VIEWS[view]?.text}</p>
      </div>

      <div className="mt-6 grid overflow-hidden rounded-t-2xl bg-white shadow-lift sm:mt-8 md:grid-cols-[15rem_1fr]">
        <div className="border-r border-line bg-page max-md:hidden">
          <p className="flex justify-between border-b border-line px-5 py-4 font-bold">
            {EXAMPLE.product} <span className="font-normal text-soft">{EXAMPLE.kept} customers</span>
          </p>
          <ul>
            {LIST.map(([name, sign]) => (
              <li
                key={name}
                className={`border-b border-line px-5 py-3 last:border-0 ${name === 'Credal' && view > 0 ? 'bg-tint' : ''}`}
              >
                <span className="block font-semibold">{name}</span>
                <span className="block text-sm text-soft">{sign}</span>
              </li>
            ))}
          </ul>
        </div>
        {/* All views share one place, so the page does not jump when they change. */}
        <div className="grid">
          {VIEWS.map(({ tab, show: Show }, index) => (
            <div
              key={tab}
              className={`col-start-1 row-start-1 p-5 transition-opacity duration-500 sm:p-8 ${
                index === view ? '' : 'invisible opacity-0'
              }`}
            >
              <Show />
            </div>
          ))}
        </div>
      </div>
      <Link
        to="/s/demo"
        className="flex min-h-14 items-center justify-center gap-2 border-t border-line bg-white font-semibold text-brand hover:bg-tint"
      >
        Open this example
        <ArrowRight className="size-5" aria-hidden />
      </Link>
    </section>
  );
}

function Groups() {
  return (
    <>
      <h3 className="text-2xl font-bold">Why these {EXAMPLE.kept}?</h3>
      <ul className="mt-5 divide-y divide-line">
        {GROUPS.map(([title, count, why]) => (
          <li key={title} className="flex items-baseline gap-5 py-3.5">
            <span className="w-8 shrink-0 text-2xl font-bold text-brand tabular-nums">{count}</span>
            <span>
              <span className="block font-semibold">{title}</span>
              <span className="text-soft">{why}</span>
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Credal() {
  return (
    <>
      <h3 className="text-2xl font-bold">Credal</h3>
      <p className="mt-1 text-soft">Enterprise platform to build and govern AI agents and MCP servers</p>
    </>
  );
}

function Proof() {
  return (
    <>
      <Credal />
      <h4 className="mt-6 font-bold">Why they are a good fit</h4>
      <p className="mt-1">It scrapes over 6M URLs a month for user agents, so it needs web data at scale.</p>
      <h4 className="mt-6 font-bold">The proof</h4>
      <p className="mt-1 text-sm text-soft">
        Listed as a Firecrawl customer, <span className="font-medium text-brand">firecrawl.dev</span>
      </p>
      <p className="mt-2 text-lg leading-relaxed sm:text-xl sm:leading-relaxed">
        <mark className="marker">
          We scrape more than 6M URLs a month for our users&rsquo; agents without any web scraping code.
        </mark>
      </p>
    </>
  );
}

function Contact() {
  return (
    <>
      <Credal />
      <h4 className="mt-6 font-bold">Who to contact</h4>
      <div className="mt-3 flex items-center gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-tint text-brand">
          <User className="size-6" aria-hidden />
        </span>
        <p>
          <span className="block text-lg font-semibold">Ravin Thambapillai</span>
          <span className="text-soft">Co-Founder &amp; CEO</span>
        </p>
      </div>
      <ul className="mt-5 space-y-2.5 text-soft">
        <li className="flex items-center gap-2.5">
          <ExternalLink className="size-4 shrink-0 text-brand" aria-hidden />
          LinkedIn profile, and the team page that names them
        </li>
        <li className="flex items-center gap-2.5">
          <AtSign className="size-4 shrink-0 text-brand" aria-hidden />
          {EXAMPLE.emails} other customers in this list publish an email
        </li>
      </ul>
    </>
  );
}

/** Findaly wrote this one for the example. */
function Letter() {
  return (
    <>
      <p className="flex items-center gap-2.5 border-b border-line pb-3 font-bold">
        <Mail className="size-5 shrink-0 text-brand" aria-hidden />
        Scraping 6M URLs a month for agents
      </p>
      <div className="mt-4 space-y-3 leading-relaxed">
        <p>Hi Ravin,</p>
        <p>
          On Firecrawl&rsquo;s site, you say{' '}
          <mark className="marker">Credal scrapes more than 6M URLs a month for users&rsquo; agents</mark> without any web
          scraping code.
        </p>
        <p>
          Olostep is a web data API that lets AI agents search, scrape, crawl and structure data from the web, and it is
          built for clean, LLM-ready data at that scale.
        </p>
        <p>Would it be worth a short look at how it could fit your agents?</p>
      </div>
    </>
  );
}
