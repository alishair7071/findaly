import { Download } from 'lucide-react';
import { useState, type Dispatch, type SetStateAction } from 'react';
import { downloadCustomers } from '../../lib/exportCustomers';
import { dayOf, hostOf, titleOf } from '../../lib/format';
import { Link } from '../../lib/navigation';
import type { Customer, Run } from '../../types';
import { Alert } from '../Alert';
import { PageTitle } from '../PageTitle';
import { CompetitorsTab } from './CompetitorsTab';
import { CustomersTab } from './CustomersTab';
import { NotKept } from './NotKept';
import { ProductTab } from './ProductTab';

interface Props {
  run: Run;
  setRun: Dispatch<SetStateAction<Run | null>>;
  error: string;
  change: (path: string, method: string, body?: unknown) => Promise<void>;
  onSave: () => void;
}

type Tab = 'customers' | 'competitors' | 'product' | 'out';

/** The results of one search, one kind of data per tab. */
export function ResultsView({ run, setRun, error, change, onSave }: Props) {
  const [tab, setTab] = useState<Tab>('customers');
  // The Outreach page links straight to one customer.
  const [pickedId, setPickedId] = useState(location.hash.slice(1));
  /** On a phone the list and the details take turns. */
  const [isOpen, setIsOpen] = useState(pickedId !== '');

  const kept = run.customers.filter((customer) => customer.status === 'kept');
  const editable = !run.demo;
  const tabs: [key: Tab, label: string, count?: number][] = [
    ['customers', 'Customers', kept.length],
    ['competitors', 'Competitors', run.competitors.filter((competitor) => !competitor.removed).length],
    ['product', 'Your product'],
    ['out', 'Left out', run.customers.length - kept.length],
  ];

  const changeCustomer = (id: string, changes: Partial<Customer>) =>
    setRun(
      (current) =>
        current && { ...current, customers: current.customers.map((c) => (c.id === id ? { ...c, ...changes } : c)) },
    );
  const decide = (id: string, keep: boolean) => change(`/customers/${id}`, 'PATCH', { kept: keep });
  const openCustomer = (id: string) => {
    setPickedId(id);
    setIsOpen(true);
    setTab('customers');
  };
  const removeCustomer = (id: string) => {
    setIsOpen(false);
    void decide(id, false);
  };

  const about = [run.demo ? 'Example' : '', run.website ? hostOf(run.website) : '', dayOf(run.createdAt)];
  return (
    <div className="space-y-5">
      <div className={`space-y-5 ${isOpen && tab === 'customers' ? 'max-lg:hidden' : ''}`}>
        <PageTitle title={run.product?.name ?? titleOf(run)} text={about.filter(Boolean).join(', ')}>
          <div className="flex flex-wrap gap-2">
            {kept.length > 0 && (
              <button type="button" className="btn-quiet" onClick={() => downloadCustomers(run, kept)}>
                <Download className="size-4" aria-hidden />
                Export list
              </button>
            )}
            <Link to="/" className="btn-quiet">
              New search
            </Link>
          </div>
        </PageTitle>

        <Alert text={run.error ?? error} />

        {editable && !run.saved && kept.length > 0 && (
          <div className="card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <p>These customers are not saved. They disappear after one day.</p>
            <button type="button" className="btn" onClick={onSave}>
              Save my customers
            </button>
          </div>
        )}

        <div role="group" aria-label="What to show" className="flex gap-x-7 overflow-x-auto border-b border-line whitespace-nowrap">
          {tabs.map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              aria-pressed={key === tab}
              onClick={() => setTab(key)}
              className={`min-h-12 border-b-3 text-lg font-semibold ${
                key === tab ? 'border-brand text-brand' : 'border-transparent text-soft hover:text-ink'
              }`}
            >
              {label} {count !== undefined && <span className="font-normal">{count}</span>}
            </button>
          ))}
        </div>
      </div>

      {tab === 'customers' && (
        <CustomersTab
          run={run}
          customers={kept}
          pickedId={pickedId}
          isOpen={isOpen}
          onPick={openCustomer}
          onClose={() => setIsOpen(false)}
          onChange={changeCustomer}
          onRemove={editable ? removeCustomer : null}
        />
      )}
      {tab === 'competitors' && (
        <CompetitorsTab
          competitors={run.competitors}
          customers={kept}
          onOpen={openCustomer}
          onRemove={editable ? (id, removed) => void change(`/competitors/${id}`, 'PATCH', { removed }) : null}
        />
      )}
      {tab === 'product' && <ProductTab run={run} />}
      {tab === 'out' && <NotKept run={run} onKeep={editable ? (id) => decide(id, true) : null} />}
    </div>
  );
}
