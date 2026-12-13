import { Check, Copy, ExternalLink, LoaderCircle, Mail, MessageSquare, RefreshCw, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { api, messageOf } from '../../lib/api';
import type { Customer, Message, MessageStatus } from '../../types';
import { Alert } from '../Alert';

interface Props {
  searchId: string;
  customer: Customer;
  onChange: (message: Message) => void;
}

/** Writes a message only when the founder asks. The founder edits it and sends it from their own account. */
export function MessageEditor({ searchId, customer, onChange }: Props) {
  const { message } = customer;
  /** What is being written now. */
  const [busy, setBusy] = useState<'message' | 'linkedin' | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const path = `/searches/${searchId}/customers/${customer.id}/message`;
  const isReply = customer.kind === 'person';
  const isNote = message?.kind === 'linkedin';
  const profile = customer.research?.contact?.linkedin;

  const attempt = async (action: () => Promise<unknown>) => {
    setError('');
    try {
      await action();
    } catch (problem) {
      setError(messageOf(problem));
    }
  };

  const write = async (linkedin: boolean) => {
    setBusy(linkedin ? 'linkedin' : 'message');
    // Only a message of the same kind is worth comparing with.
    const previous = message && linkedin === isNote ? message.body : null;
    await attempt(async () => onChange(await api<Message>(path, 'POST', { previous, linkedin })));
    setBusy(null);
  };

  if (!message) {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2.5">
        <button type="button" className="btn" onClick={() => void write(false)} disabled={busy !== null}>
          {busy === 'message' ? (
            <LoaderCircle className="size-5 animate-spin" aria-hidden />
          ) : isReply ? (
            <MessageSquare className="size-5" aria-hidden />
          ) : (
            <Mail className="size-5" aria-hidden />
          )}
          {busy === 'message' ? 'Writing…' : isReply ? 'Write a reply' : 'Write outreach email'}
        </button>
        {profile && (
          <button type="button" className="btn-quiet" onClick={() => void write(true)} disabled={busy !== null}>
            {busy === 'linkedin' ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden />
            ) : (
              <UserPlus className="size-4" aria-hidden />
            )}
            {busy === 'linkedin' ? 'Writing…' : 'Write LinkedIn message'}
          </button>
        )}
        </div>
        <Alert text={error} />
      </div>
    );
  }

  const edit = (part: Partial<Message>) => {
    onChange({ ...message, ...part });
    setCopied(false);
  };
  const save = () => {
    const to = message.to?.trim() || null;
    if (!message.body.trim()) return;
    if (to && !/^\S+@\S+\.\S+$/.test(to)) return setError('This email address is not complete.');
    void attempt(() => api(path, 'PUT', { to, subject: message.subject, body: message.body }));
  };
  const setStatus = (status: MessageStatus) => {
    onChange({ ...message, status });
    void attempt(() => api(path, 'PATCH', { status }));
  };
  const copy = () =>
    navigator.clipboard.writeText(isReply || isNote ? message.body : `${message.subject}\n\n${message.body}`).then(
      () => setCopied(true),
      () => setError('Copying was blocked. Select the text and copy it yourself.'),
    );
  const gmail = `https://mail.google.com/mail/?${new URLSearchParams({
    view: 'cm',
    fs: '1',
    to: message.to ?? '',
    su: message.subject,
    body: message.body,
  })}`;

  return (
    <section className="space-y-4 rounded-2xl border border-line bg-page p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-bold">{isReply ? 'Your reply' : isNote ? 'Your LinkedIn message' : 'Your email'}</h3>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-quiet" onClick={() => void write(isNote)} disabled={busy !== null}>
            <RefreshCw className={`size-4 ${busy ? 'animate-spin' : ''}`} aria-hidden />
            {busy ? 'Writing…' : 'Write another'}
          </button>
          {(profile || isNote) && (
            <button type="button" className="btn-quiet" onClick={() => void write(!isNote)} disabled={busy !== null}>
              {isNote ? 'Email instead' : 'LinkedIn instead'}
            </button>
          )}
        </div>
      </div>
      {!isReply && !isNote && (
        <>
          <label className="block text-sm font-semibold">
            To
            <input
              type="email"
              className="field mt-1 text-base font-normal"
              placeholder={
                customer.research?.contactUrl ? 'No public email. Use their contact page.' : 'No public email found. Add one yourself.'
              }
              value={message.to ?? ''}
              onChange={(event) => edit({ to: event.target.value })}
              onBlur={save}
            />
          </label>
          <label className="block text-sm font-semibold">
            Subject
            <input
              className="field mt-1 text-base font-normal"
              value={message.subject}
              maxLength={300}
              onChange={(event) => edit({ subject: event.target.value })}
              onBlur={save}
            />
          </label>
        </>
      )}
      <label className="block text-sm font-semibold">
        Message
        <textarea
          className="field mt-1 field-sizing-content min-h-28 text-base leading-relaxed font-normal"
          value={message.body}
          maxLength={isNote ? 300 : 5000}
          onChange={(event) => edit({ body: event.target.value })}
          onBlur={save}
        />
      </label>
      <div className="flex flex-wrap gap-2.5">
        <a className="btn" href={isReply ? customer.proofs[0]?.url : isNote ? (profile ?? '') : gmail} target="_blank" rel="noreferrer">
          <ExternalLink className="size-4" aria-hidden />
          {isReply ? 'Open the thread' : isNote ? 'Open their profile' : 'Open in Gmail'}
        </a>
        <button type="button" className="btn-quiet" onClick={() => void copy()}>
          {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copied ? 'Copied' : 'Copy'}
        </button>
        <button
          type="button"
          className="btn-quiet"
          onClick={() => setStatus(message.status === 'draft' ? 'sent' : 'draft')}
        >
          {message.status === 'draft' ? 'Mark as sent' : 'Mark as not sent'}
        </button>
      </div>
      {isNote && (
        <p className="text-sm text-soft">
          {message.body.length} of 300 characters. Some free LinkedIn accounts allow only 200 in an invitation.
        </p>
      )}
      <p className="text-sm text-soft">Findaly never sends anything. You check it and send it yourself.</p>
      <Alert text={error} />
    </section>
  );
}
