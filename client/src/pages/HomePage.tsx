import type { User } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';
import { Alert } from '../components/Alert';
import { Clippings } from '../components/home/Clippings';
import { Compare } from '../components/home/Compare';
import { HowItWorks } from '../components/home/HowItWorks';
import { Preview } from '../components/home/Preview';
import { Questions } from '../components/home/Questions';
import { RealSearch } from '../components/home/RealSearch';
import { SearchCard } from '../components/SearchCard';
import { StartForm } from '../components/start/StartForm';
import { EXAMPLE } from '../lib/example';
import { hostOf } from '../lib/format';
import { Link } from '../lib/navigation';
import { useLoad } from '../lib/useLoad';
import { useSearches } from '../lib/useSearches';
import type { Profile, Start } from '../types';

/** "My searches" has all of them. */
const SHOWN = 6;

/** The founder starts a search here and stays here. Each search is a card below the form. */
export function HomePage({ user }: { user: User | null | undefined }) {
  const { searches, error, busy, start, stop, again, remove } = useSearches(user);
  const { data: profile } = useLoad<Profile>('/profile', Boolean(user));
  const [started, setStarted] = useState(0);
  const cards = useRef<HTMLElement>(null);

  const search = async (from: Start) => {
    await start(from);
    setStarted((count) => count + 1);
  };
  // The new card may be below the screen.
  useEffect(() => {
    if (started > 0) cards.current?.scrollIntoView({ block: 'nearest' });
  }, [started]);

  // The founder's own website is filled in until it has a search.
  const website = profile?.website;
  const isNew = searches !== null && !searches.some((one) => one.website === website);
  const isRunning = searches?.some((one) => one.status === 'running') ?? false;

  // A founder who already has searches comes here to work, not to read about Findaly.
  const isVisitor = user === null || searches?.length === 0;

  return (
    <>
      <section className="wrap grid items-center gap-x-14 gap-y-12 pt-10 pb-16 sm:pt-16 lg:grid-cols-[6fr_5fr] lg:pb-20">
        <div className="min-w-0">
          <h1 className="text-[2.6rem] leading-[1.08] font-bold tracking-[-0.04em] text-balance sm:text-6xl sm:leading-[1.06] xl:text-7xl xl:leading-[1.04]">
            Find your next customers, <span className="marker marker-draw">with proof</span>
          </h1>
          <p className="mt-6 mb-8 max-w-xl text-lg text-soft sm:text-xl">
            Tell Findaly what you sell. It searches the live web for companies that need it, and shows you the exact
            words that prove it.
          </p>
          {/* A new key gives an empty form for the next product. */}
          <StartForm key={started} website={website && isNew ? hostOf(website) : ''} onSearch={search} />
          <p className="my-4 text-soft">
            {user ? 'It takes about 3 minutes.' : 'No login needed. It takes about 3 minutes.'}
          </p>
          <Alert text={error} />
        </div>
        <Clippings />
      </section>

      {searches && searches.length > 0 && (
        <section ref={cards} className="wrap scroll-mt-22 scroll-mb-6 pb-16 sm:pb-20">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-2xl font-bold">Your products</h2>
            {searches.length > SHOWN && (
              <Link to="/searches" className="text-link">
                See all {searches.length}
              </Link>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {searches.slice(0, SHOWN).map((one) => (
              <SearchCard key={one.id} search={one} busy={busy} onStop={stop} onAgain={again} onRemove={remove} />
            ))}
          </div>
          {isRunning && (
            <p className="mt-4 text-soft">
              While you wait,{' '}
              <Link to="/s/demo" className="text-link">
                see a finished search for {EXAMPLE.product}
              </Link>
            </p>
          )}
        </section>
      )}

      {isVisitor && (
        <>
          <div className="wrap pb-20 sm:pb-28">
            <Preview />
          </div>
          <HowItWorks />
          <RealSearch />
          <Compare />
          <Questions />
          <section className="wrap pb-20 sm:pb-28">
            <div className="ruled rounded-3xl bg-deep px-4 py-12 sm:px-12 sm:py-16">
              <h2 className="title max-w-2xl text-white">Who needs your product today?</h2>
              <p className="mt-4 mb-8 text-lg text-deep-soft">Start with your website. You need no account.</p>
              <div className="rounded-2xl bg-page p-4 sm:p-6">
                <StartForm key={started} onSearch={search} />
              </div>
            </div>
          </section>
        </>
      )}
    </>
  );
}
