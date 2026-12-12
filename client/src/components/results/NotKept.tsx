import type { Customer, Run } from '../../types';

interface Props {
  run: Run;
  onKeep: ((id: string) => Promise<void>) | null;
}

/** Every name that was left out, with the reason, so the founder can check the decision. */
export function NotKept({ run, onKeep }: Props) {
  const rejected = run.customers.filter((customer) => customer.status === 'rejected');
  const unchecked = run.customers.filter((customer) => customer.status === 'candidate');
  return (
    <div className="space-y-5">
      <Names
        title="Not a fit"
        text={`Each one shows the reason.${onKeep ? ' If you disagree, put it back.' : ''}`}
        button="Put back"
        customers={rejected}
        noteOf={(customer) => customer.rejectReason}
        onKeep={onKeep}
      />
      <Names
        title="Not checked yet"
        text="Findaly found these names too, but did not check them. Add one if you know that it fits."
        button="Add"
        customers={unchecked}
        noteOf={(customer) => customer.proofs[0]?.quote}
        onKeep={onKeep}
      />
      {rejected.length + unchecked.length === 0 && <p className="card p-6 text-soft">Nothing was left out.</p>}
    </div>
  );
}

interface NamesProps {
  title: string;
  text: string;
  button: string;
  customers: Customer[];
  noteOf: (customer: Customer) => string | null | undefined;
  onKeep: Props['onKeep'];
}

function Names({ title, text, button, customers, noteOf, onKeep }: NamesProps) {
  if (customers.length === 0) return null;
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="text-lg font-bold">
        {title} <span className="font-normal text-soft">{customers.length}</span>
      </h2>
      <p className="mt-1 text-soft">{text}</p>
      <ul className="mt-2 divide-y divide-line">
        {customers.map((customer) => (
          <li key={customer.id} className="flex items-center justify-between gap-4 py-3">
            <span className="min-w-0">
              <a
                href={customer.proofs[0]?.url}
                target="_blank"
                rel="noreferrer"
                className="font-semibold hover:underline"
              >
                {customer.name}
              </a>
              <span className="block text-sm break-words text-soft">{noteOf(customer)}</span>
            </span>
            {onKeep && (
              <button type="button" className="btn-quiet shrink-0" onClick={() => void onKeep(customer.id)}>
                {button}
                <span className="sr-only"> {customer.name}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
