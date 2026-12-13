import type { CSSProperties } from 'react';
import { CLIPPINGS } from '../../lib/example';
import { Link } from '../../lib/navigation';

const TILT = ['lg:-rotate-2 lg:mr-10', 'lg:rotate-1 lg:ml-12', 'lg:-rotate-1 lg:mr-6'];

/** Pieces of real pages with the proof marked, so a visitor understands the idea before reading. */
export function Clippings() {
  return (
    <div>
      <ul className="space-y-4 lg:-space-y-2">
        {CLIPPINGS.map(({ id, name, source, host, before, quote, after }, index) => (
          <li key={id} className={`relative hover:z-10 ${TILT[index]} ${index === 2 ? 'max-lg:hidden' : ''}`}>
            <Link
              to={`/s/demo#${id}`}
              className="block rounded-2xl border border-line bg-white p-5 shadow-lift transition-transform hover:-translate-y-1"
            >
              <p className="flex flex-wrap justify-between gap-x-4 text-sm text-soft">
                {source}
                <span className="font-medium text-brand">{host}</span>
              </p>
              <p className="mt-2 text-lg leading-relaxed text-soft">
                {before}
                <mark className="marker marker-draw" style={{ '--wait': `${0.9 + index * 0.6}s` } as CSSProperties}>
                  {quote}
                </mark>
                {after}
              </p>
              <p className="mt-2 font-bold">{name}</p>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-5 text-sm text-soft lg:text-right">Real words from real pages, found for Olostep.</p>
    </div>
  );
}
