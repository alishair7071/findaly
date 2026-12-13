import { hostOf } from '../../lib/format';
import type { Customer, Run } from '../../types';
import { bestFirst, labelOf, ProofQuote } from '../ProofQuote';
import { ContactSection } from './ContactSection';
import { MessageEditor } from './MessageEditor';

interface Props {
  run: Run;
  customer: Customer;
  onChange: (changes: Partial<Customer>) => void;
  /** Without it the search cannot be changed. */
  onRemove: (() => void) | null;
}

export function CustomerDetails({ run, customer, onChange, onRemove }: Props) {
  const { name, kind, website, research, proofs } = customer;
  const isPerson = kind === 'person';
  const what = research?.what ?? (isPerson && proofs[0] ? `Person on ${hostOf(proofs[0].url)}` : null);
  const why =
    research?.why ??
    (isPerson
      ? `They wrote about this problem in public, and ${run.product?.name ?? 'your product'} could help them.`
      : 'You added this one yourself. Findaly has not researched it.');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-[1_1_16rem]">
          <h2 className="text-3xl font-bold break-words">{name}</h2>
          {what && <p className="mt-1 text-soft">{what}</p>}
          {website && (
            <a href={website} target="_blank" rel="noreferrer" className="text-link mt-1 inline-block">
              {hostOf(website)}
            </a>
          )}
        </div>
        {onRemove && (
          <button type="button" className="btn-quiet" onClick={onRemove}>
            Not a fit
          </button>
        )}
      </div>

      <section>
        <h3 className="text-lg font-bold">Why they are a good fit</h3>
        <p className="mt-1">{why}</p>
      </section>

      <section>
        <h3 className="mb-2 text-lg font-bold">The proof</h3>
        <div className="space-y-4">
          {bestFirst(proofs)
            .slice(0, 3)
            .map((proof) => (
              <ProofQuote
                key={proof.source + proof.url}
                label={labelOf(proof)}
                quote={proof.quote}
                url={proof.url}
                date={proof.date}
                name={name}
              />
            ))}
          {website && research?.quote && !proofs.some((proof) => proof.quote.includes(research.quote ?? '')) && (
            <ProofQuote label="On its own website" quote={research.quote} url={website} name={name} />
          )}
        </div>
      </section>

      <ContactSection searchId={run.id} customer={customer} canLook={!run.demo} onChange={onChange} />

      <MessageEditor searchId={run.id} customer={customer} onChange={(message) => onChange({ message })} />
    </div>
  );
}
