import { ExternalLink, LoaderCircle, UserSearch } from 'lucide-react';
import { useState } from 'react';
import { api, messageOf } from '../../lib/api';
import type { Customer } from '../../types';
import { Alert } from '../Alert';

interface Props {
  searchId: string;
  customer: Customer;
  /** The shared example cannot look for more people. */
  canLook: boolean;
  onChange: (changes: Partial<Customer>) => void;
}

/** Whom to write to. The name and the role are always on the public page that is linked. */
export function ContactSection({ searchId, customer, canLook, onChange }: Props) {
  const [busy, setBusy] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');
  const { research, website } = customer;
  if (!research || !website) return null;
  const { contact, email, contactUrl } = research;
  const mayLook = canLook && !contact && !notFound;
  if (!contact && !email && !contactUrl && !mayLook && !notFound) return null;

  const look = async () => {
    setBusy(true);
    setError('');
    try {
      const found = await api<NonNullable<Customer['research']>>(`/searches/${searchId}/customers/${customer.id}/contact`, 'POST');
      if (found.contact) onChange({ research: found });
      else setNotFound(true);
    } catch (problem) {
      setError(messageOf(problem));
    }
    setBusy(false);
  };

  return (
    <section>
      <h3 className="font-bold">Who to contact</h3>
      {contact && (
        <p className="mt-1 break-words">
          <span className="font-semibold">{contact.name}</span>, {contact.role}
        </p>
      )}
      {notFound && <p className="mt-1 text-soft">We found no public page that names the right person.</p>}
      <p className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {contact && <Source url={contact.url} text="Where we found this" />}
        {email && (
          <a href={`mailto:${email}`} className="font-medium break-all text-brand hover:underline">
            {email}
          </a>
        )}
        {!email && contactUrl && <Source url={contactUrl} text="Their contact page" />}
      </p>
      {mayLook && (
        <button type="button" className="btn-quiet mt-2" onClick={() => void look()} disabled={busy}>
          {busy ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <UserSearch className="size-4" aria-hidden />}
          {busy ? 'Looking…' : 'Find the right person'}
        </button>
      )}
      <Alert text={error} />
    </section>
  );
}

const Source = ({ url, text }: { url: string; text: string }) => (
  <a
    href={url}
    target="_blank"
    rel="noreferrer"
    className="inline-flex items-center gap-1 font-medium text-brand hover:underline"
  >
    {text}
    <ExternalLink className="size-3.5" aria-hidden />
  </a>
);
