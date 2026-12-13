import { AtSign, ExternalLink, LoaderCircle, UserSearch } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { api, messageOf } from '../../lib/api';
import type { Customer } from '../../types';
import { Alert } from '../Alert';

type Wanted = 'person' | 'email';

interface Props {
  searchId: string;
  customer: Customer;
  /** The shared example cannot look for more. */
  canLook: boolean;
  onChange: (changes: Partial<Customer>) => void;
}

/** Whom to write to and how. Everything here is published, and nothing is guessed. */
export function ContactSection({ searchId, customer, canLook, onChange }: Props) {
  const [busy, setBusy] = useState<Wanted | null>(null);
  const [noPerson, setNoPerson] = useState(false);
  const [error, setError] = useState('');
  const { research, website } = customer;
  if (!research || !website) return null;
  const { contact, email, emailUrl, phone, linkedin, x, contactUrl, emailSearched } = research;
  const noEmail = !email && emailSearched;
  const isPersonal = Boolean(
    email && contact && email.split('@')[0]?.split(/[._-]/)[0] === contact.name.toLowerCase().split(/\s+/)[0],
  );
  const hasCompany = (email && !isPersonal) || phone || linkedin || x || contactUrl;
  if (!contact && !hasCompany && !canLook) return null;

  const emailLinks = email && (
    <>
      <a href={`mailto:${email}`} className="font-medium break-all text-brand hover:underline">
        {email}
      </a>
      {emailUrl && <Out url={emailUrl} text="Where the email is published" />}
    </>
  );

  const look = async (find: Wanted) => {
    setBusy(find);
    setError('');
    try {
      const path = `/searches/${searchId}/customers/${customer.id}/contact`;
      const found = await api<NonNullable<Customer['research']>>(path, 'POST', { find });
      onChange({ research: found });
      if (find === 'person' && !found.contact) setNoPerson(true);
    } catch (problem) {
      setError(messageOf(problem));
    }
    setBusy(null);
  };
  const button = (find: Wanted, text: string, icon: ReactNode) => (
    <button type="button" className="btn-quiet" onClick={() => void look(find)} disabled={busy !== null}>
      {busy === find ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : icon}
      {busy === find ? 'Looking…' : text}
    </button>
  );

  return (
    <section className="space-y-3">
      <h3 className="text-lg font-bold">Who to contact</h3>
      {contact && (
        <div>
          <p className="break-words">
            <span className="font-semibold">{contact.name}</span>, {contact.role}
          </p>
          <Row>
            {isPersonal && emailLinks}
            {contact.linkedin && <Out url={contact.linkedin} text="LinkedIn profile" />}
            {contact.url !== contact.linkedin && <Out url={contact.url} text="Where we found this" />}
          </Row>
        </div>
      )}
      {hasCompany && (
        <div>
          <p className="text-sm text-soft">The company</p>
          <Row>
            {!isPersonal && emailLinks}
            {phone && (
              <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className="font-medium text-brand hover:underline">
                {phone}
              </a>
            )}
            {contactUrl && <Out url={contactUrl} text="Contact page" />}
            {linkedin && <Out url={linkedin} text="LinkedIn" />}
            {x && <Out url={x} text="X" />}
          </Row>
        </div>
      )}
      {noPerson && <p className="text-sm text-soft">We found no public page that names the right person.</p>}
      {noEmail && <p className="text-sm text-soft">We found no published email, and we never guess one.</p>}
      {canLook && ((!contact && !noPerson) || (!email && !noEmail)) && (
        <div className="flex flex-wrap gap-2">
          {!contact && !noPerson && button('person', 'Find the right person', <UserSearch className="size-4" aria-hidden />)}
          {!email && !noEmail && button('email', 'Find email', <AtSign className="size-4" aria-hidden />)}
        </div>
      )}
      <Alert text={error} />
    </section>
  );
}

const Row = ({ children }: { children: ReactNode }) => (
  <p className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-sm">{children}</p>
);

const Out = ({ url, text }: { url: string; text: string }) => (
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
