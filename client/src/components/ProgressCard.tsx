import { useEffect, useState, type CSSProperties } from 'react';
import { progressOf, titleOf } from '../lib/format';
import type { SearchSummary } from '../types';
import { Steps } from './Steps';

/** The steps of a search in four parts. */
const PARTS: [title: string, keys: string[]][] = [
  ['Learn your market', ['product', 'competitors']],
  ['Search four sources', ['competitor_customer', 'hiring', 'complaint', 'web']],
  ['Check the proof', ['list', 'filter', 'research']],
  ['Reach them', ['contact']],
];

interface Props {
  search: SearchSummary;
  busy: boolean;
  onStop: (id: string) => void;
}

/** What is done and what Findaly is doing now. Results stay hidden until they are checked. */
export function ProgressCard({ search, busy, onStop }: Props) {
  const name = search.name ?? titleOf(search);
  const { percent, now } = progressOf(search.steps);
  return (
    <article className="card col-span-full overflow-hidden shadow-lift">
      <div className="on-dark ruled bg-deep p-5 text-white sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h3 className="min-w-0 flex-[1_1_16rem] text-2xl font-bold break-words sm:text-3xl">
            Finding customers for {name}
          </h3>
          <button
            type="button"
            className="min-h-11 rounded-xl border border-deep-soft/50 px-4 font-medium transition-colors hover:border-white disabled:opacity-60"
            disabled={busy}
            onClick={() => onStop(search.id)}
          >
            Stop
            <span className="sr-only"> the search for {name}</span>
          </button>
        </div>

        <div className="mt-8 grid items-end gap-x-12 gap-y-8 md:grid-cols-2">
          <div>
            <p className="text-6xl font-bold tracking-tighter tabular-nums sm:text-7xl">{percent}%</p>
            <p role="status" className="mt-3 text-lg font-semibold">
              <span className="marker py-0.5">{now}</span>
            </p>
          </div>
          <Reading />
        </div>

        <div
          role="progressbar"
          aria-label={`Progress for ${name}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="mt-8 h-2 overflow-hidden rounded-full bg-deep-line"
        >
          <div
            className="h-full rounded-full bg-mark transition-[width] duration-700"
            style={{ width: `${percent}%` }}
          />
        </div>
        <p className="mt-4 flex flex-wrap justify-between gap-x-6 gap-y-1 text-deep-soft">
          <span>This takes about 3 minutes. You can leave this page and come back.</span>
          <Clock since={search.createdAt} />
        </p>
      </div>

      <ol className="grid sm:grid-cols-2 lg:grid-cols-4">
        {PARTS.map(([title, keys]) => {
          const steps = search.steps.filter((step) => keys.includes(step.key));
          const isNow = steps.some((step) => step.status === 'running');
          return (
            <li
              key={title}
              className={`border-line p-5 transition-colors max-lg:border-b sm:p-6 lg:border-r lg:last:border-r-0 ${isNow ? 'bg-tint' : ''}`}
            >
              <h4 className="mb-4 font-bold">{title}</h4>
              <Steps steps={steps} />
            </li>
          );
        })}
      </ol>
    </article>
  );
}

/** How long each line of the page is, and which part of it gets marked. */
const LINES: [width: number, from?: number, to?: number][] = [[92], [78, 12, 58], [96], [64], [88, 30, 84], [72], [90, 4, 46]];

/** A page being read: the pen marks one line after another. */
function Reading() {
  return (
    <div aria-hidden className="space-y-3 max-md:hidden">
      {LINES.map(([width, from, to], index) => (
        <div key={index} className="relative h-2.5 rounded-sm bg-white/12" style={{ width: `${width}%` }}>
          {from !== undefined && to !== undefined && (
            <span
              className="absolute -inset-y-1 origin-left animate-[read_4.5s_ease-in-out_infinite_backwards] rounded-sm bg-mark"
              style={{ left: `${from}%`, width: `${to - from}%`, animationDelay: `${index * 0.35}s` } as CSSProperties}
            />
          )}
        </div>
      ))}
    </div>
  );
}

/** The time since the search started, such as "1:24". */
function Clock({ since }: { since: string }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.floor((now - Date.parse(since)) / 1000));
  return (
    <span className="font-semibold text-white tabular-nums">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
      <span className="sr-only"> since the search started</span>
    </span>
  );
}
