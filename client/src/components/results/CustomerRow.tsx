import { ageOf, hostOf } from '../../lib/format';
import type { Customer, Proof } from '../../types';

export const STATUS = { draft: 'To send', sent: 'Sent', replied: 'Replied' } as const;

/** How many customers get the "Best match" mark. */
const BEST = 3;

/** In a few words, what shows that this customer needs the product. */
function signOf({ source, competitor, url, date }: Proof): string {
  if (source === 'competitor_customer') return competitor ? `Uses ${competitor}` : 'Uses a competitor';
  if (source === 'hiring') return date ? `Hiring now, posted ${ageOf(date)}` : 'Hiring now';
  return source === 'complaint' ? `Wrote on ${hostOf(url)} ${ageOf(date)}`.trim() : 'What it does fits';
}

interface Props {
  customer: Customer;
  isPicked: boolean;
  onPick: () => void;
}

export function CustomerRow({ customer, isPicked, onPick }: Props) {
  const signs = [...new Set(customer.proofs.map(signOf))];
  return (
    <li>
      <button
        type="button"
        aria-pressed={isPicked}
        onClick={onPick}
        className={`flex w-full items-start gap-3 px-5 py-3.5 text-left transition-colors ${
          isPicked ? 'lg:bg-tint lg:shadow-[inset_4px_0_0_var(--color-brand)]' : 'hover:bg-page'
        }`}
      >
        <span className="min-w-0 flex-1">
          <span className="block font-semibold break-words">{customer.name}</span>
          <span className="block text-sm break-words text-soft">{signs.join(', ')}</span>
        </span>
        <span className="text-right text-sm leading-6 font-semibold whitespace-nowrap">
          {customer.rank !== null && customer.rank <= BEST && (
            <span className="marker">Best match</span>
          )}
          {customer.message && <span className="block text-brand">{STATUS[customer.message.status]}</span>}
        </span>
      </button>
    </li>
  );
}
