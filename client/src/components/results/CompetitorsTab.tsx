import { hostOf } from '../../lib/format';
import type { Competitor, Customer, Source } from '../../types';

/** How a customer is connected to a competitor. */
const HOW: Record<Source, string> = {
  competitor_customer: 'uses it',
  hiring: 'names it in a job post',
  complaint: 'wrote about it',
  web: 'names it',
};

interface Props {
  competitors: Competitor[];
  /** Only the good ones, best first. */
  customers: Customer[];
  onOpen: (customerId: string) => void;
  /** Without it the list is only for reading. */
  onRemove: ((id: string, removed: boolean) => void) | null;
}

/** Every competitor, with the customers that already use it. */
export function CompetitorsTab({ competitors, customers, onOpen, onRemove }: Props) {
  if (competitors.length === 0) return <p className="card p-6 text-soft">No competitors were found.</p>;
  return (
    <div className="space-y-5">
      {onRemove && (
        <p className="text-soft">Not a competitor? Remove it, and customers found only through it leave your list.</p>
      )}
      {competitors.map(({ id, name, website, description, removed }) => {
        const linked = customers.flatMap((customer) => {
          const proof = customer.proofs.find((one) => one.competitor === name);
          return proof ? [{ customer, how: HOW[proof.source] }] : [];
        });
        return (
          <section key={id} className="card p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-[1_1_16rem]">
                <h2 className={`text-lg font-bold break-words ${removed ? 'text-soft line-through' : ''}`}>{name}</h2>
                <a href={website} target="_blank" rel="noreferrer" className="text-link">
                  {hostOf(website)}
                </a>
                <p className="mt-1 text-soft">{description}</p>
              </div>
              {onRemove && (
                <button type="button" className="btn-quiet" onClick={() => onRemove(id, !removed)}>
                  {removed ? 'Add back' : 'Remove'}
                  <span className="sr-only"> {name}</span>
                </button>
              )}
            </div>
            {!removed && (
              <div className="mt-4 border-t border-line pt-4">
                {linked.length === 0 ? (
                  <p className="text-soft">None of your customers are connected to {name}.</p>
                ) : (
                  <>
                    <h3 className="font-semibold">
                      Your customers connected to {name} <span className="font-normal text-soft">{linked.length}</span>
                    </h3>
                    <ul className="mt-2 grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
                      {linked.map(({ customer, how }) => (
                        <li key={customer.id} className="min-w-0 py-1.5 break-words">
                          <button type="button" className="text-link text-left" onClick={() => onOpen(customer.id)}>
                            {customer.name}
                          </button>{' '}
                          <span className="text-sm text-soft">{how}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
