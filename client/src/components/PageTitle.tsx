import type { ReactNode } from 'react';

export function PageTitle({ title, text, children }: { title: string; text: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 flex-[1_1_18rem]">
        <h1 className="title break-words">{title}</h1>
        <p className="mt-2 text-lg text-soft">{text}</p>
      </div>
      {children}
    </div>
  );
}
