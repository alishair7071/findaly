import type { User } from '@supabase/supabase-js';
import { Alert } from '../components/Alert';
import { PageTitle } from '../components/PageTitle';
import { SearchCard } from '../components/SearchCard';
import { Link } from '../lib/navigation';
import { useSearches } from '../lib/useSearches';

export function SearchesPage({ user }: { user: User }) {
  const { searches, error, busy, stop, again, remove } = useSearches(user);
  return (
    <div className="space-y-6">
      <PageTitle title="My searches" text="Open a product to see its customers, competitors and emails.">
        <Link to="/" className="btn">
          New search
        </Link>
      </PageTitle>
      <Alert text={error} />
      {!searches && !error && <p className="text-soft">Loading…</p>}
      {searches?.length === 0 && (
        <p className="card p-6 text-soft">You have no searches yet. Start one, and its customers will be saved here.</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {searches?.map((search) => (
          <SearchCard
            key={search.id}
            search={search}
            busy={busy}
            onStop={stop}
            onAgain={again}
            onRemove={remove}
            manage
          />
        ))}
      </div>
    </div>
  );
}
