import { ExternalLink, LoaderCircle } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { api, messageOf } from '../../lib/api';
import { hostOf } from '../../lib/format';
import type { Start, WebsiteOption } from '../../types';

interface Props {
  /** Filled in for the founder. They can change it. */
  initial?: string;
  button: string;
  onSearch: (start: Start) => Promise<void>;
  /** The product has no website, so the founder wants to describe it. */
  onDescribe: (name: string) => void;
}

/** Takes a website or a product name. A name is looked up, and the founder confirms the website before the search. */
export function SearchBox({ initial = '', button, onSearch, onDescribe }: Props) {
  const [typed, setTyped] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  /** Websites found for a name, best first. Null until a name was looked up. */
  const [options, setOptions] = useState<WebsiteOption[] | null>(null);
  const errorId = useId();
  const text = typed ?? initial;

  const attempt = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setBusy(false);
    }
  };

  const search = async (website: string) => {
    await onSearch({ website });
    setTyped('');
    setOptions(null);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setOptions(null);
    void attempt(async () => {
      const found = await api<{ website: string | null; options: WebsiteOption[] }>('/websites', 'POST', { text });
      if (found.website) await search(found.website);
      else setOptions(found.options);
    });
  };

  const option = options?.[0];
  return (
    <div>
      <form onSubmit={submit}>
        <div className="flex flex-col gap-2.5 rounded-2xl sm:flex-row sm:border sm:border-line sm:bg-white sm:p-2 sm:shadow-lift sm:focus-within:border-brand">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Your product's website or name</span>
            <input
              className="field py-3.5 text-lg sm:border-transparent sm:outline-none sm:hover:border-transparent"
              placeholder="yourproduct.com or just its name"
              autoCapitalize="none"
              spellCheck={false}
              aria-describedby={error ? errorId : undefined}
              value={text}
              minLength={2}
              maxLength={300}
              onChange={(event) => {
                setTyped(event.target.value);
                setOptions(null);
              }}
              required
            />
          </label>
          <button className="btn px-6 py-3.5 text-lg" disabled={busy}>
            {busy && !options && <LoaderCircle className="size-5 animate-spin" aria-hidden />}
            {button}
          </button>
        </div>
      </form>

      {options && (
        <section role="status" className="card mt-4 p-5">
          {option ? (
            <>
              <h2 className="text-lg font-bold">Is this your website?</h2>
              <a
                href={option.website}
                target="_blank"
                rel="noreferrer"
                className="text-link mt-3 inline-flex items-center gap-1.5 text-lg break-all"
              >
                {hostOf(option.website)}
                <ExternalLink className="size-4 shrink-0" aria-label="opens in a new tab" />
              </a>
              <p className="mt-1 font-medium break-words">{option.title}</p>
              <p className="mt-1 line-clamp-2 text-sm text-soft">{option.description}</p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  className="btn"
                  disabled={busy}
                  onClick={() => void attempt(() => search(option.website))}
                >
                  {busy && <LoaderCircle className="size-5 animate-spin" aria-hidden />}
                  Yes, find customers
                </button>
                <button
                  type="button"
                  className="btn-quiet"
                  disabled={busy}
                  onClick={() => setOptions(options.slice(1))}
                >
                  No, not mine
                </button>
              </div>
            </>
          ) : (
            <>
              <h2 className="text-lg font-bold">We could not find your website</h2>
              <p className="mt-1 text-soft">Type its full address above, or describe your product in your own words.</p>
              <button type="button" className="btn mt-4" onClick={() => onDescribe(text.trim())}>
                Describe my product
              </button>
            </>
          )}
        </section>
      )}

      {error && (
        <p id={errorId} role="alert" className="mt-3 font-medium text-bad">
          {error}
        </p>
      )}
    </div>
  );
}
