import type { User } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { Alert } from '../components/Alert';
import { ResultsView } from '../components/results/ResultsView';
import { ProgressCard } from '../components/SearchCard';
import { go, Link } from '../lib/navigation';
import { useSearch } from '../lib/useSearch';
import { summaryOf } from '../lib/useSearches';

/** The search to save as soon as the guest has logged in. */
const SAVE_AFTER_LOGIN = 'findaly-save-after-login';

/** Everything Findaly found for one product. */
export function ResultsPage({ searchId, user }: { searchId: string; user: User | null | undefined }) {
  const { run, setRun, error, change } = useSearch(searchId, user?.id);
  const [stopping, setStopping] = useState(false);

  const waiting = run !== null && Boolean(user) && !run.saved && !run.demo && run.status !== 'running';
  useEffect(() => {
    if (!waiting || sessionStorage.getItem(SAVE_AFTER_LOGIN) !== searchId) return;
    sessionStorage.removeItem(SAVE_AFTER_LOGIN);
    void change('/save', 'POST');
  }, [waiting, searchId, change]);

  const save = () => {
    if (user) return void change('/save', 'POST');
    sessionStorage.setItem(SAVE_AFTER_LOGIN, searchId);
    go(`/login?next=/s/${searchId}`);
  };
  const stop = async () => {
    setStopping(true);
    await change('/stop', 'POST');
    go('/');
  };

  if (!run) {
    return error ? (
      <div className="mx-auto max-w-2xl space-y-5 py-12">
        <Alert text={error} />
        <Link to="/" className="btn">
          Find customers
        </Link>
      </div>
    ) : (
      <p role="status" className="py-12 text-center text-soft">
        Loading…
      </p>
    );
  }
  if (run.status === 'running') {
    return (
      <div className="mx-auto max-w-3xl py-6">
        <ProgressCard search={summaryOf(run)} busy={stopping} onStop={() => void stop()} />
      </div>
    );
  }
  return <ResultsView run={run} setRun={setRun} error={error} change={change} onSave={save} />;
}
