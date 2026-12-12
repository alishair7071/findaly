import { LoaderCircle } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { messageOf } from '../../lib/api';
import type { Details, Start } from '../../types';
import { Alert } from '../Alert';

/** The server asks for the same length. Fewer words do not say what the product is. */
const SHORTEST = 40;

interface Props {
  initial: Details;
  onSearch: (start: Start) => Promise<void>;
}

/** For a product without a website, such as a physical one. The founder's words replace the website. */
export function DescribeForm({ initial, onSearch }: Props) {
  const [details, setDetails] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (part: Partial<Details>) => setDetails({ ...details, ...part });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (details.description.trim().length < SHORTEST) {
      return setError('Please write a little more, so Findaly understands what you sell.');
    }
    setBusy(true);
    setError('');
    try {
      await onSearch({ details });
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card space-y-4 p-5 sm:p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold">
          Product name
          <input
            className="field mt-1 text-base font-normal"
            placeholder="Cedar Soap"
            value={details.name}
            minLength={2}
            maxLength={80}
            onChange={(event) => set({ name: event.target.value })}
            required
          />
        </label>
        <label className="block text-sm font-semibold">
          Where do you sell it? <span className="font-normal text-soft">Optional</span>
          <input
            className="field mt-1 text-base font-normal"
            placeholder="Lahore, or anywhere"
            value={details.place}
            maxLength={100}
            onChange={(event) => set({ place: event.target.value })}
          />
        </label>
      </div>
      <label className="block text-sm font-semibold">
        What is it, and who needs it?
        <textarea
          className="field mt-1 field-sizing-content min-h-32 text-base leading-relaxed font-normal"
          placeholder="Handmade soap bars in small sizes, without plastic. Small hotels, guest houses and gift shops buy them in boxes of 100."
          value={details.description}
          maxLength={2000}
          onChange={(event) => set({ description: event.target.value })}
          required
        />
      </label>
      <button className="btn px-6 py-3.5 text-lg max-sm:w-full" disabled={busy}>
        {busy && <LoaderCircle className="size-5 animate-spin" aria-hidden />}
        Find customers
      </button>
      <Alert text={error} />
    </form>
  );
}
