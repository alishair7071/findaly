import type { User } from '@supabase/supabase-js';
import { useEffect, useState, type ComponentType } from 'react';
import { Footer } from './components/Footer';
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
      <main className="flex-1">
        <Page path={path} user={user} />
      </main>
      <Footer />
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
  const searchId = path.match(/^\/s\/([\w-]+)$/)?.[1];
  if (!Private && !searchId && path !== '/login') return <HomePage user={user} />;
  if (user === undefined && !searchId) return null;
  return (
    <div className="wrap py-8 sm:py-10">
      {searchId ? (
        <ResultsPage key={searchId} searchId={searchId} user={user} />
      ) : Private && user ? (
        <Private key={user.id} user={user} />
      ) : (
        <LoginPage user={user ?? null} next={Private ? path : null} />
      )}
    </div>
  );
}
