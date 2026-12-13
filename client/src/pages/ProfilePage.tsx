import { useState, type FormEvent } from 'react';
import { Alert } from '../components/Alert';
import { PageTitle } from '../components/PageTitle';
import { ProgressBar } from '../components/ProgressBar';
import { api, messageOf, supabase } from '../lib/api';
import { go } from '../lib/navigation';
import { useLoad } from '../lib/useLoad';
import type { Profile } from '../types';

export function ProfilePage() {
  const { data, error } = useLoad<Profile>('/profile', true);
  return (
    <div className="space-y-6">
      <PageTitle title="Profile" text="Findaly uses this to sign your emails and to start your searches." />
      <Alert text={error} />
      {data ? <ProfileForm profile={data} /> : !error && <p className="text-soft">Loading…</p>}
    </div>
  );
}

const SECTIONS = [
  {
    title: 'About you',
    fields: [
      { key: 'name', label: 'Name', hint: 'Your name', autoComplete: 'name' },
      { key: 'role', label: 'Role', hint: 'Founder', autoComplete: 'organization-title' },
    ],
  },
  {
    title: 'Your product',
    fields: [
      { key: 'company', label: 'Product name', hint: 'Your product', autoComplete: 'organization' },
      { key: 'website', label: 'Website', hint: 'yourproduct.com', autoComplete: 'url' },
    ],
  },
] as const;

function ProfileForm({ profile }: { profile: Profile }) {
  const [form, setForm] = useState({
    name: profile.name,
    role: profile.role,
    company: profile.company,
    website: profile.website,
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const { used, limit } = profile.searches;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const saved = await api<Profile>('/profile', 'PATCH', form);
      setForm({ name: saved.name, role: saved.role, company: saved.company, website: saved.website });
      setMessage('Saved');
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr]">
      <form onSubmit={save} className="space-y-6">
        {SECTIONS.map(({ title, fields }) => (
          <section key={title} className="card p-5 sm:p-6">
            <h2 className="text-xl font-bold">{title}</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {fields.map(({ key, label, hint, autoComplete }) => (
                <label key={key} className="block text-sm font-semibold">
                  {label}
                  <input
                    className="field mt-1 text-base font-normal"
                    placeholder={hint}
                    autoComplete={autoComplete}
                    maxLength={120}
                    value={form[key]}
                    onChange={(event) => {
                      setForm({ ...form, [key]: event.target.value });
                      setMessage('');
                    }}
                  />
                </label>
              ))}
            </div>
            {title === 'Your product' && (
              <p className="mt-3 text-soft">The website is filled in for you when you start a new search.</p>
            )}
          </section>
        ))}
        <div className="flex items-center gap-4">
          <button className="btn" disabled={busy}>
            {busy ? 'Saving…' : 'Save changes'}
          </button>
          <span role="status" className="font-semibold text-brand">
            {message}
          </span>
        </div>
        <Alert text={error} />
      </form>

      <div className="space-y-6">
        <section className="card p-5 sm:p-6">
          <h2 className="text-xl font-bold">How your emails end</h2>
          <p className="mt-3 rounded-xl bg-page p-4 leading-relaxed break-words whitespace-pre-line">
            {`Best,\n${form.name || 'Your name'}\n${[form.role, form.company || 'Your product'].filter(Boolean).join(', ')}\n${form.website || 'yourproduct.com'}`}
          </p>
        </section>
        <section className="card p-5 sm:p-6">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-xl font-bold">Searches today</h2>
            <p className="font-semibold">
              {used} of {limit}
            </p>
          </div>
          <ProgressBar percent={Math.min(100, Math.round((used / limit) * 100))} label="Searches used today" />
        </section>
        <section className="card p-5 sm:p-6">
          <h2 className="text-xl font-bold">Account</h2>
          <p className="mt-1 mb-4 break-words text-soft">{profile.email}</p>
          <button type="button" className="btn-quiet" onClick={() => void supabase?.auth.signOut().then(() => go('/'))}>
            Log out
          </button>
        </section>
      </div>
    </div>
  );
}
