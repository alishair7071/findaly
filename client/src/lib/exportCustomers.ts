import { bestFirst, labelOf } from '../components/ProofQuote';
import type { Customer, Run } from '../types';
import { titleOf } from './format';

const STATUS = { draft: 'To send', sent: 'Sent', replied: 'Replied' } as const;

const COLUMNS: [title: string, value: (customer: Customer) => string | number | null | undefined][] = [
  ['Rank', ({ rank }) => rank],
  ['Customer', ({ name }) => name],
  ['Website', ({ website }) => website],
  ['What they do', ({ research }) => research?.what],
  ['Why they fit', ({ research }) => research?.why],
  ['Contact', ({ research }) => research?.contact?.name],
  ['Role', ({ research }) => research?.contact?.role],
  ['Their LinkedIn', ({ research }) => research?.contact?.linkedin],
  ['Email', ({ message, research }) => message?.to || research?.email],
  ['Phone', ({ research }) => research?.phone],
  ['Contact page', ({ research }) => research?.contactUrl],
  ['Company LinkedIn', ({ research }) => research?.linkedin],
  ['Company X', ({ research }) => research?.x],
  ['Proof from', ({ proofs }) => proofOf(proofs, labelOf)],
  ['Proof', ({ proofs }) => proofOf(proofs, (proof) => proof.quote)],
  ['Proof link', ({ proofs }) => proofOf(proofs, (proof) => proof.url)],
  ['Posted on', ({ proofs }) => proofOf(proofs, (proof) => proof.date ?? '')],
  ['Message status', ({ message }) => message && STATUS[message.status]],
  ['Subject', ({ message }) => message?.subject],
  ['Message', ({ message }) => message?.body],
];

const proofOf = (proofs: Customer['proofs'], read: (proof: Customer['proofs'][number]) => string) => {
  const best = bestFirst(proofs)[0];
  return best ? read(best) : '';
};

/** Text from websites must never run as a formula in Excel, so such cells start with an apostrophe. */
function cell(value: string | number | null | undefined): string {
  const text = String(value ?? '');
  const safe = typeof value === 'string' && /^\s*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** One row per customer, in a format that Excel and Google Sheets open directly. */
export const toCsv = (customers: Customer[]) =>
  [COLUMNS.map(([title]) => cell(title)), ...customers.map((customer) => COLUMNS.map(([, value]) => cell(value(customer))))]
    .map((row) => row.join(','))
    .join('\r\n');

export function downloadCustomers(run: Run, customers: Customer[]): void {
  // Without this first mark, Excel shows letters such as é wrongly.
  const url = URL.createObjectURL(new Blob(['﻿', toCsv(customers)], { type: 'text/csv;charset=utf-8' }));
  const name = (run.product?.name ?? titleOf(run)).replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase();
  const link = Object.assign(document.createElement('a'), { href: url, download: `findaly-${name}-customers.csv` });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
