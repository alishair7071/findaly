import type { User } from '@supabase/supabase-js';
import { CircleCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { googleLogin, messageOf, supabase } from '../lib/api';
import { go, Link } from '../lib/navigation';

const REASONS = [
  'Every search stays saved',
  'See who you wrote to and who replied',
  'Your name and role in every email',
  'More searches every day',
];

/** Only pages of this app, so a link can never send someone to another website after the login. */
function pageAfterLogin(next: string | null): string {
  const wanted = next ?? new URLSearchParams(location.search).get('next') ?? '';
  return /^\/[\w/-]*$/.test(wanted) && !wanted.startsWith('//') ? wanted : '/';
}

export function LoginPage({ user, next }: { user: User | null; next: string | null }) {
  const [isNew, setIsNew] = useState(false);
  const [hasGoogle, setHasGoogle] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const after = pageAfterLogin(next);

  useEffect(() => void googleLogin.then(setHasGoogle), []);
  useEffect(() => {
    if (user) go(after);
  }, [user, after]);

  if (!supabase) return <p className="py-12 text-center text-soft">Login is not set up on this server.</p>;
  const auth = supabase.auth;
  const returnTo = location.origin + after;

  const attempt = async (action: () => Promise<string>) => {
    setBusy(true);
    setMessage('');
    try {
      setMessage(await action());
    } catch (error) {
      setMessage(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email')).trim();
    const password = String(form.get('password'));
    void attempt(async () => {
      if (!isNew) {
        const { error } = await auth.signInWithPassword({ email, password });
        if (error) throw error;
        return '';
      }
      const { data, error } = await auth.signUp({
        email,
        password,
        options: { data: { full_name: String(form.get('name')).trim() }, emailRedirectTo: returnTo },
      });
      if (error) throw error;
      return data.session ? '' : 'Check your email and open the link to finish creating your account.';
    });
  };

  const google = () =>
    void attempt(async () => {
      const { error } = await auth.signInWithOAuth({ provider: 'google', options: { redirectTo: returnTo } });
      if (error) throw error;
      return '';
    });

  return (
    <div className="grid items-center gap-x-16 gap-y-12 py-4 sm:py-10 lg:grid-cols-[6fr_5fr]">
      <section className="max-lg:order-last">
        <h1 className="title">Keep the customers <span className="marker marker-draw">you find</span></h1>
        <ul className="mt-8 space-y-4 text-lg">
          {REASONS.map((reason) => (
            <li key={reason} className="flex gap-3">
              <CircleCheck className="mt-1 size-5 shrink-0 text-brand" aria-hidden />
              {reason}
            </li>
          ))}
        </ul>
        <Link to="/" className="text-link mt-6 inline-flex min-h-11 items-center">
          Continue without login
        </Link>
      </section>

      <section className="card p-6 shadow-lift sm:p-8">
        <h2 className="mb-6 text-2xl font-bold">{isNew ? 'Create your account' : 'Log in'}</h2>
        {hasGoogle && (
          <>
            <button type="button" className="btn-quiet w-full" disabled={busy} onClick={google}>
              Continue with Google
            </button>
            <p className="my-4 text-center text-sm text-soft">or use your email</p>
          </>
        )}
        <form onSubmit={submit} className="space-y-4">
          {isNew && (
            <label className="block text-sm font-semibold">
              Name
              <input
                name="name"
                className="field mt-1 text-base font-normal"
                autoComplete="name"
                required
                maxLength={120}
              />
            </label>
          )}
          <label className="block text-sm font-semibold">
            Email
            <input
              name="email"
              type="email"
              className="field mt-1 text-base font-normal"
              autoComplete="email"
              required
            />
          </label>
          <label className="block text-sm font-semibold">
            Password
            <input
              name="password"
              type="password"
              className="field mt-1 text-base font-normal"
              autoComplete={isNew ? 'new-password' : 'current-password'}
              minLength={isNew ? 8 : undefined}
              required
            />
          </label>
          <button className="btn w-full" disabled={busy}>
            {isNew ? 'Create account' : 'Log in'}
          </button>
        </form>
        <p role="status" className="my-3 min-h-6">
          {message}
        </p>
        <button
          type="button"
          className="text-link min-h-11"
          onClick={() => {
            setIsNew(!isNew);
            setMessage('');
          }}
        >
          {isNew ? 'I already have an account' : 'Create a new account'}
        </button>
      </section>
    </div>
  );
}
