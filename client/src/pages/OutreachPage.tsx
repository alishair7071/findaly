import { useEffect, useState } from 'react';
import { Alert } from '../components/Alert';
import { STATUS } from '../components/results/CustomerRow';
import { PageTitle } from '../components/PageTitle';
import { Pills } from '../components/Pills';
import { api, messageOf } from '../lib/api';
import { Link } from '../lib/navigation';
import type { MessageStatus, SavedMessage } from '../types';

type Filter = 'all' | MessageStatus;
const STATUSES = Object.keys(STATUS) as MessageStatus[];

/** The first real sentence, without "Hi … team". */
const openingOf = (body: string) => body.split(/\n+/).find((line) => line && !/^(hi|hello|dear)\b/i.test(line)) ?? body;

export function OutreachPage() {
  const [messages, setMessages] = useState<SavedMessage[] | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [error, setError] = useState('');

  useEffect(() => {
    api<SavedMessage[]>('/outreach').then(setMessages, (problem: unknown) => setError(messageOf(problem)));
  }, []);

  const setStatus = async (message: SavedMessage, status: MessageStatus) => {
    const show = (next: MessageStatus) =>
      setMessages((all) => all && all.map((m) => (m.customerId === message.customerId ? { ...m, status: next } : m)));
    show(status);
    setError('');
    try {
      await api(`/searches/${message.searchId}/customers/${message.customerId}/message`, 'PATCH', { status });
    } catch (problem) {
      show(message.status);
      setError(messageOf(problem));
    }
  };

  const shown = messages?.filter((message) => filter === 'all' || message.status === filter) ?? [];
  const options = (['all', ...STATUSES] as Filter[]).map((key) => ({
    key,
    label: key === 'all' ? 'All' : STATUS[key],
    count: messages?.filter((message) => key === 'all' || message.status === key).length ?? 0,
  }));

  return (
    <div className="space-y-6">
      <PageTitle title="Outreach" text="Every message you wrote, so you know who to follow up with." />
      <Alert text={error} />
      {!messages && !error && <p className="text-soft">Loading…</p>}
      {messages?.length === 0 && (
        <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
          <p className="text-soft">
            You have not written anything yet. Open a search, choose a customer and write an email.
          </p>
          <Link to="/searches" className="btn">
            Open my searches
          </Link>
        </div>
      )}
      {messages && messages.length > 0 && (
        <>
          <Pills label="Filter by status" options={options} value={filter} onPick={setFilter} />
          <ul className="card divide-y divide-line">
            {shown.length === 0 && <li className="p-6 text-soft">Nothing here yet.</li>}
            {shown.map((message) => (
              <li key={message.customerId} className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
                <div className="min-w-0 flex-[1_1_20rem]">
                  <h2 className="font-bold break-words">
                    {message.customer} <span className="font-normal text-soft">for {message.product}</span>
                  </h2>
                  <p className="font-medium">{{ reply: 'Public reply', linkedin: 'LinkedIn message', email: message.subject }[message.kind]}</p>
                  <p className="line-clamp-2 text-sm text-soft">{openingOf(message.body)}</p>
                </div>
                <label className="flex items-center gap-2 text-sm text-soft">
                  Status
                  <select
                    className="field w-auto text-base text-ink"
                    value={message.status}
                    onChange={(event) => void setStatus(message, event.target.value as MessageStatus)}
                  >
                    {STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {STATUS[status]}
                      </option>
                    ))}
                  </select>
                </label>
                <Link to={`/s/${message.searchId}#${message.customerId}`} className="btn-quiet">
                  Open
                </Link>
              </li>
            ))}
          </ul>
          <p className="text-soft">
            You send from your own account, then set the status here. Findaly never sends anything.
          </p>
        </>
      )}
    </div>
  );
}
