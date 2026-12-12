import { ArrowLeft } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { Customer, Message, Run, Source } from '../../types';
import { CustomerDetails } from './CustomerDetails';
import { CustomerRow } from './CustomerRow';

/** A customer with more than one kind of proof goes into the first group that fits. */
const GROUPS: [source: Source, title: string][] = [
  ['competitor_customer', 'Use your competitors'],
  ['hiring', 'Hiring for this work'],
  ['complaint', 'Asked in public'],
  ['web', 'Found on the web'],
];
const groupOf = (customer: Customer) => GROUPS.find(([source]) => customer.sources.includes(source))?.[1];

interface Props {
  run: Run;
  /** Only the good ones, best first. */
  customers: Customer[];
  pickedId: string;
  /** On a phone the list and the details take turns. */
  isOpen: boolean;
  onPick: (id: string) => void;
  onClose: () => void;
  onMessage: (id: string, message: Message) => void;
  onRemove: ((id: string) => void) | null;
}

export function CustomersTab({ run, customers, pickedId, isOpen, onPick, onClose, onMessage, onRemove }: Props) {
  const details = useRef<HTMLElement>(null);
  const groups = GROUPS.map(([, title]) => ({
    title,
    members: customers.filter((customer) => groupOf(customer) === title),
  })).filter(({ members }) => members.length > 0);
  const picked = customers.find((customer) => customer.id === pickedId) ?? groups[0]?.members[0];

  // Choosing a customer far down the list must not leave its details above the screen.
  useEffect(() => {
    if (pickedId && (details.current?.getBoundingClientRect().top ?? 0) < 0) details.current?.scrollIntoView();
  }, [pickedId, isOpen]);

  if (!picked) {
    return (
      <p className="card p-6 text-soft">
        No customers with proof were found this time. Look under Left out, or start a new search and say more about what
        you sell and who needs it.
      </p>
    );
  }
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <div
        className={`card divide-y divide-line overflow-hidden lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto ${
          isOpen ? 'max-lg:hidden' : ''
        }`}
      >
        {groups.map(({ title, members }) => (
          <section key={title}>
            <h2 className="flex justify-between gap-3 border-b border-line bg-page px-4 py-2.5 text-sm font-semibold">
              {title}
              <span className="font-normal text-soft">{members.length}</span>
            </h2>
            <ul className="divide-y divide-line">
              {members.map((customer) => (
                <CustomerRow
                  key={customer.id}
                  customer={customer}
                  isPicked={customer.id === picked.id}
                  onPick={() => onPick(customer.id)}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>
      <article
        ref={details}
        aria-label="Customer details"
        className={`card scroll-mt-4 p-5 sm:p-7 ${isOpen ? '' : 'max-lg:hidden'}`}
      >
        <button type="button" className="text-link mb-3 flex min-h-11 items-center gap-1.5 lg:hidden" onClick={onClose}>
          <ArrowLeft className="size-4" aria-hidden />
          All customers
        </button>
        <CustomerDetails
          key={picked.id}
          run={run}
          customer={picked}
          onMessage={(message) => onMessage(picked.id, message)}
          onRemove={onRemove && (() => onRemove(picked.id))}
        />
      </article>
    </div>
  );
}
