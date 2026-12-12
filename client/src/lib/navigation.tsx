import type { MouseEvent, ReactNode } from 'react';

export function go(path: string) {
  history.pushState(null, '', path);
  dispatchEvent(new PopStateEvent('popstate'));
  scrollTo(0, 0);
}

interface Props {
  to: string;
  className?: string;
  /** Marks the page the visitor is on. */
  current?: boolean;
  onGo?: () => void;
  children: ReactNode;
}

export function Link({ to, className, current, onGo, children }: Props) {
  const open = (event: MouseEvent) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    onGo?.();
    go(to);
  };
  return (
    <a href={to} onClick={open} className={className} aria-current={current ? 'page' : undefined}>
      {children}
    </a>
  );
}
