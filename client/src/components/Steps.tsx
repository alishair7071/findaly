import { Circle, CircleCheck, CircleX, LoaderCircle } from 'lucide-react';
import type { Step } from '../types';

const ICON = {
  waiting: <Circle className="size-5 text-line" aria-label="Waiting" />,
  running: <LoaderCircle className="size-5 animate-spin text-brand" aria-label="Working" />,
  done: <CircleCheck className="size-5 text-brand" aria-label="Done" />,
  failed: <CircleX className="size-5 text-bad" aria-label="Did not work" />,
};

interface Props {
  steps: Step[];
  /** Two columns where there is room. */
  wide?: boolean;
}

export function Steps({ steps, wide = false }: Props) {
  return (
    <ol className={`grid gap-x-8 gap-y-4 ${wide ? 'sm:grid-flow-col sm:grid-cols-2 sm:grid-rows-5' : ''}`}>
      {steps.map((step) => (
        <li key={step.key} className="flex items-start gap-3">
          <span className="mt-0.5 shrink-0">{ICON[step.status]}</span>
          <span className="min-w-0">
            <span className={{ waiting: 'text-soft', running: 'font-semibold', done: '', failed: '' }[step.status]}>
              {step.label}
            </span>
            {step.detail && <span className="block text-sm break-words text-soft">{step.detail}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}
