import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { dayOf, hostOf, startOf, titleOf } from '../lib/format';
import { Link } from '../lib/navigation';
import type { SearchSummary, Start } from '../types';
import { ProgressCard } from './ProgressCard';

interface Props {
  search: SearchSummary;
  busy: boolean;
  onAgain: (start: Start) => void;
  onStop: (id: string) => void;
  onRemove: (search: SearchSummary) => void;
  /** Adds "Search again" and "Delete" to a finished search. */
  manage?: boolean;
}

/** One product. It shows the progress while Findaly works, and then opens the results. */
export function SearchCard({ search, busy, onStop, onAgain, onRemove, manage = false }: Props) {
  if (search.status === 'running') return <ProgressCard search={search} busy={busy} onStop={onStop} />;

  const name = search.name ?? titleOf(search);
  const about = `${search.website ? hostOf(search.website) : 'No website'}, ${dayOf(search.createdAt)}`;
  const again = (text: string) => (
    <button type="button" className="btn-quiet" disabled={busy} onClick={() => onAgain(startOf(search))}>
      {text}
      <span className="sr-only"> for {name}</span>
    </button>
  );

  if (search.status === 'failed' && search.customers === 0) {
    return (
      <article className="card flex flex-col p-5">
        <h3 className="text-lg font-bold break-words">{name}</h3>
        <p className="text-sm text-soft">{about}</p>
        <p className="mt-3 mb-4 break-words">{search.error ?? 'This search did not finish.'}</p>
        <div className="mt-auto flex flex-wrap gap-2">
          {again('Try again')}
          <button type="button" className="btn-quiet" disabled={busy} onClick={() => onRemove(search)}>
            Remove
            <span className="sr-only"> {name}</span>
          </button>
        </div>
      </article>
    );
  }

  const messages = [
    search.drafts > 0 && `${search.drafts} to send`,
    search.sent > 0 && `${search.sent} sent`,
    search.replied > 0 && `${search.replied} replied`,
  ].filter(Boolean);
  return (
    <article className="card flex flex-col transition hover:border-brand hover:shadow-lift">
      <Link to={`/s/${search.id}`} className="group flex flex-1 items-center justify-between gap-4 rounded-2xl p-5">
        <div className="min-w-0 self-start">
          <h3 className="text-xl font-bold break-words group-hover:text-brand">{name}</h3>
          <p className="text-sm break-words text-soft">{about}</p>
          <p className="mt-4 font-semibold">
            {search.customers === 0 ? (
              'No customers found'
            ) : (
              <span className="marker">
                {search.customers} {search.customers === 1 ? 'customer' : 'customers'}
              </span>
            )}
          </p>
          {messages.length > 0 && <p className="text-sm text-soft">{messages.join(', ')}</p>}
        </div>
        <ArrowRight className="size-5 shrink-0 text-brand transition-transform group-hover:translate-x-1" aria-hidden />
      </Link>
      {manage && (
        <div className="flex flex-wrap gap-2 border-t border-line px-5 py-3">
          {again('Search again')}
          <DeleteButton name={name} busy={busy} onDelete={() => onRemove(search)} />
        </div>
      )}
    </article>
  );
}

/** Deleting cannot be undone, so the button asks once more. */
function DeleteButton({ name, busy, onDelete }: { name: string; busy: boolean; onDelete: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className="btn-quiet" onClick={() => setAsking(true)}>
        Delete
        <span className="sr-only"> {name}</span>
      </button>
    );
  }
  return (
    <>
      <button
        type="button"
        className="btn-quiet border-bad text-bad hover:border-bad"
        disabled={busy}
        onClick={onDelete}
      >
        Delete for good
      </button>
      <button type="button" className="btn-quiet" onClick={() => setAsking(false)}>
        Keep it
      </button>
    </>
  );
}
