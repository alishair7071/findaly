import { ExternalLink } from 'lucide-react';
import { ageOf } from '../lib/format';
import type { Proof } from '../types';

const SOURCE_LABEL = {
  competitor_customer: "Competitor's customer",
  hiring: 'Hiring post',
  complaint: 'Public complaint',
  web: 'Web search',
};

export const labelOf = (proof: Proof) =>
  proof.source === 'competitor_customer' && proof.competitor
    ? `Listed as a ${proof.competitor} customer`
    : SOURCE_LABEL[proof.source];

/** Rows of customer logos have almost only names in them, such as "Gamma You.com Sprinklr Ada". */
export function isLogoRow(quote: string): boolean {
  const words = quote.split(/\s+/);
  return words.filter((word) => /^[A-Z0-9]/.test(word)).length / words.length > 0.5;
}

/** Real sentences say more than a logo, so they come first. Two job posts with the same words count once. */
export const bestFirst = (proofs: Proof[]) =>
  [...new Map(proofs.map((proof) => [proof.quote, proof])).values()].sort(
    (a, b) => Number(isLogoRow(a.quote)) - Number(isLogoRow(b.quote)),
  );

interface Props {
  label: string;
  quote: string;
  url: string;
  date?: string | null;
  /** In a row of logos only this name is marked. */
  name: string;
}

/** The exact words, marked like on paper, with the page they came from. */
export function ProofQuote({ label, quote, url, date, name }: Props) {
  const start = isLogoRow(quote) ? quote.toLowerCase().indexOf(name.toLowerCase()) : -1;
  const [from, to] = start === -1 ? [0, quote.length] : [start, start + name.length];
  const age = ageOf(date);
  return (
    <div className="text-sm">
      <p className="text-soft">
        {label},{' '}
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-medium text-brand hover:underline"
        >
          {new URL(url).hostname.replace(/^www\./, '')}
          <ExternalLink className="size-3.5" aria-hidden />
        </a>
        {age && <span className="font-semibold text-ink">, posted {age}</span>}
      </p>
      <blockquote className="mt-1 text-base leading-relaxed break-words">
        <span className="text-soft">{quote.slice(0, from)}</span>
        <mark className="box-decoration-clone bg-mark px-1 py-0.5 text-ink">{quote.slice(from, to)}</mark>
        <span className="text-soft">{quote.slice(to)}</span>
      </blockquote>
    </div>
  );
}
