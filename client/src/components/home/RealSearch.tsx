import { EXAMPLE, NAMES } from '../../lib/example';

const NUMBERS = [
  [EXAMPLE.found, 'possible customers found'],
  [EXAMPLE.kept, 'kept, each with its proof'],
  [EXAMPLE.emails, 'with a published email'],
  [EXAMPLE.people, 'with the right person named'],
] as const;

/** All names of one real search. The marked ones stayed in the list. */
export function RealSearch() {
  return (
    <section className="wrap py-20 sm:py-28">
      <div className="grid gap-x-12 gap-y-5 lg:grid-cols-[3fr_2fr] lg:items-end">
        <h2 className="title">
          <span className="inline-block">{EXAMPLE.found} names found.</span>{' '}
          <span className="inline-block">{EXAMPLE.kept} worth your time.</span>
        </h2>
        <p className="text-lg text-soft">
          This is everything one real search found for {EXAMPLE.product}. Findaly marked the ones with good proof and left
          out the rest, so you do not have to check them.
        </p>
      </div>
      <ul className="mt-12 flex flex-wrap gap-x-4 gap-y-1.5 text-lg leading-relaxed font-semibold sm:gap-x-6 sm:text-2xl sm:leading-relaxed">
        {NAMES.map(([name, kept], index) => (
          <li key={index} className={kept ? '' : 'font-normal text-soft/85'}>
            {kept ? <span className="marker marker-scroll">{name}</span> : name}
            {kept && <span className="sr-only"> (kept)</span>}
          </li>
        ))}
      </ul>
      <dl className="mt-14 grid grid-cols-2 gap-x-6 gap-y-8 border-t border-line pt-8 lg:grid-cols-4">
        {NUMBERS.map(([number, label]) => (
          <div key={label} className="flex flex-col-reverse justify-end">
            <dt className="text-soft">{label}</dt>
            <dd className="text-5xl font-bold tracking-tighter text-brand tabular-nums sm:text-6xl">{number}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
