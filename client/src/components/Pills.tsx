interface Props<Key extends string> {
  label: string;
  options: { key: Key; label: string; count: number }[];
  value: Key;
  onPick: (key: Key) => void;
}

/** Filter buttons. Each one shows how many items are behind it. */
export function Pills<Key extends string>({ label, options, value, onPick }: Props<Key>) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          aria-pressed={option.key === value}
          onClick={() => onPick(option.key)}
          className={`min-h-11 rounded-full border px-4 font-medium transition-colors ${
            option.key === value ? 'border-brand bg-brand text-white' : 'border-line bg-white hover:border-brand'
          }`}
        >
          {option.label} {option.count}
        </button>
      ))}
    </div>
  );
}
