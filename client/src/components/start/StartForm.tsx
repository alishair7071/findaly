import { useState } from 'react';
import type { Details, Start } from '../../types';
import { SearchBox } from './SearchBox';
import { DescribeForm } from './DescribeForm';

const WAYS = { website: 'Website or name', describe: 'No website' } as const;

interface Props {
  /** The founder's website, filled in for them. */
  website?: string;
  /** Opens the description, filled in with what the founder wrote before. */
  details?: Details | null;
  button?: string;
  onSearch: (start: Start) => Promise<void>;
}

/** The two ways to start a search. */
export function StartForm({ website, details = null, button = 'Find customers', onSearch }: Props) {
  const [way, setWay] = useState<keyof typeof WAYS>(details ? 'describe' : 'website');
  const [name, setName] = useState('');

  return (
    <div>
      <div
        role="group"
        aria-label="How to start"
        className="mb-4 inline-flex rounded-2xl border border-line bg-white p-1"
      >
        {(Object.keys(WAYS) as (keyof typeof WAYS)[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={key === way}
            onClick={() => setWay(key)}
            className={`min-h-11 rounded-xl px-4 font-semibold transition-colors ${
              key === way ? 'bg-tint text-brand' : 'text-soft hover:text-ink'
            }`}
          >
            {WAYS[key]}
          </button>
        ))}
      </div>
      {/* Both stay on the page, so changing your mind never loses what you wrote. */}
      <div hidden={way !== 'website'}>
        <SearchBox
          button={button}
          initial={website}
          onSearch={onSearch}
          onDescribe={(typed) => {
            setName(typed);
            setWay('describe');
          }}
        />
      </div>
      <div hidden={way !== 'describe'}>
        <DescribeForm key={name} initial={details ?? { name, description: '', place: '' }} onSearch={onSearch} />
      </div>
    </div>
  );
}
