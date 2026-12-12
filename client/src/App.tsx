import type { User } from '@supabase/supabase-js';
import { useEffect, useState, type ComponentType } from 'react';
import { Header } from './components/Header';
import { supabase } from './lib/api';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { OutreachPage } from './pages/OutreachPage';
import { ProfilePage } from './pages/ProfilePage';
import { ResultsPage } from './pages/ResultsPage';
import { SearchesPage } from './pages/SearchesPage';

export function App() {
  const [path, setPath] = useState(location.pathname);
  /** Undefined until we know whether the founder is logged in. */
  const [user, setUser] = useState<User | null | undefined>(supabase ? undefined : null);

  useEffect(() => {
    const update = () => setPath(location.pathname);
    addEventListener('popstate', update);
    return () => removeEventListener('popstate', update);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      <Header path={path} user={user} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Page path={path} user={user} />
      </main>
      <footer className="px-4 py-6 text-center text-sm text-soft">
        Web data by{' '}
        <a className="underline hover:text-brand" href="https://www.olostep.com" target="_blank" rel="noreferrer">
          Olostep
        </a>
      </footer>
    </div>
  );
}

/** These show the founder's own data, so they need a login. */
const PRIVATE: Record<string, ComponentType<{ user: User }> | undefined> = {
  '/searches': SearchesPage,
  '/outreach': OutreachPage,
  '/profile': ProfilePage,
};

function Page({ path, user }: { path: string; user: User | null | undefined }) {
  const Private = PRIVATE[path];
  if (Private || path === '/login') {
    if (user === undefined) return null;
    return Private && user ? (
      <Private key={user.id} user={user} />
    ) : (
      <LoginPage user={user} next={Private ? path : null} />
    );
  }
  const searchId = path.match(/^\/s\/([\w-]+)$/)?.[1] ?? null;
  return searchId ? <ResultsPage key={searchId} searchId={searchId} user={user} /> : <HomePage user={user} />;
}
