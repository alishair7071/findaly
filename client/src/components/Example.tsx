import { Link } from '../lib/navigation';
import type { Customer, Run } from '../types';
import { isLogoRow, labelOf, ProofQuote } from './ProofQuote';

/** Three real results, one from each strong source, so a visitor sees the outcome before searching. */
export function Example({ run }: { run: Run }) {
  const kept = run.customers.filter((customer) => customer.status === 'kept');
  const picks = (['complaint', 'hiring', 'competitor_customer'] as const).flatMap((source) => {
    const proofOf = (customer: Customer) =>
      customer.proofs.find((proof) => proof.source === source && !isLogoRow(proof.quote));
    const customer = kept.find(proofOf);
    const proof = customer && proofOf(customer);
    return proof ? [{ customer, proof }] : [];
  });
  return (
    <section className="mt-12">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">A finished search for {run.product?.name}</h2>
        <Link to="/s/demo" className="text-link">
          See all {kept.length} customers
        </Link>
      </div>
      <ul className="card mt-3 divide-y divide-line">
        {picks.map(({ customer, proof }) => (
          <li key={customer.id} className="px-4 py-4 sm:px-5">
            <h3 className="mb-1 font-bold">{customer.name}</h3>
            <ProofQuote label={labelOf(proof)} quote={proof.quote} url={proof.url} name={customer.name} />
          </li>
        ))}
      </ul>
    </section>
  );
}
