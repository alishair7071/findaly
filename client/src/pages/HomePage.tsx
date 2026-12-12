import type { User } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';
import { Alert } from '../components/Alert';
import { Example } from '../components/Example';
import { SearchCard } from '../components/SearchCard';
import { StartForm } from '../components/start/StartForm';
import { hostOf } from '../lib/format';
import { Link } from '../lib/navigation';
import { useLoad } from '../lib/useLoad';
import { useSearches } from '../lib/useSearches';
import type { Profile, Run, Start } from '../types';

/** "My searches" has all of them. */
const SHOWN = 6;

/** The founder starts a search here and stays here. Each search is a card below the form. */
export function HomePage({ user }: { user: User | null | undefined }) {
  const { searches, error, busy, start, stop, again, remove } = useSearches(user);
  const { data: demo } = useLoad<Run>('/searches/demo', true);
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

  return (
    <div className="mx-auto max-w-3xl py-6 sm:py-10">
      <h1 className="text-4xl leading-[1.16] font-bold tracking-tight text-balance sm:text-5xl sm:leading-[1.16]">
        Find your next customers, <span className="box-decoration-clone bg-mark px-1.5">with proof</span>
      </h1>
      <p className="mt-4 mb-6 max-w-xl text-lg text-soft">
        Tell Findaly what you sell. It searches the live web for companies that need it, and shows you the exact words
        that prove it.
      </p>
      {/* A new key gives an empty form for the next product. */}
      <StartForm key={started} website={website && isNew ? hostOf(website) : ''} onSearch={search} />
      <p className="my-4 text-soft">
        {user ? 'It takes about 3 minutes.' : 'No login needed. It takes about 3 minutes.'}
      </p>
      <Alert text={error} />

      {searches && searches.length > 0 && (
        <section ref={cards} className="mt-8 scroll-my-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">Your products</h2>
            {searches.length > SHOWN && (
              <Link to="/searches" className="text-link">
                See all {searches.length}
              </Link>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {searches.slice(0, SHOWN).map((one) => (
              <SearchCard key={one.id} search={one} busy={busy} onStop={stop} onAgain={again} onRemove={remove} />
            ))}
          </div>
          {isRunning && demo && (
            <p className="mt-4 text-soft">
              While you wait,{' '}
              <Link to="/s/demo" className="text-link">
                see a finished search for {demo.product?.name}
              </Link>
            </p>
          )}
        </section>
      )}
      {searches?.length === 0 && demo && <Example run={demo} />}
    </div>
  );
}
