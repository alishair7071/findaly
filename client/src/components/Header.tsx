import type { User } from '@supabase/supabase-js';
import { CircleUser, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { supabase } from '../lib/api';
import { Link } from '../lib/navigation';

const PAGES = [
  ['/', 'Find customers'],
  ['/searches', 'My searches'],
  ['/outreach', 'Outreach'],
] as const;

export function Header({ path, user }: { path: string; user: User | null | undefined }) {
  const [open, setOpen] = useState(false);
  const isHere = (page: string) => page === path || (page === '/' && path.startsWith('/s/'));
  const look = (page: string) =>
    `flex min-h-11 items-center gap-2 rounded-xl px-3.5 transition-colors ${
      isHere(page) ? 'bg-tint font-semibold text-brand' : 'font-medium text-soft hover:text-ink'
    }`;
  const close = () => setOpen(false);

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-white">
      <div className="wrap flex flex-wrap items-center gap-x-8 py-2.5">
        <Link to="/" onGo={close} className="flex min-h-11 items-center gap-2.5 text-xl font-bold tracking-tight">
          <img src="/icon.svg" alt="" className="size-8" />
          Findaly
        </Link>
        {/* Without a database there is nothing to save, so there is only one page. */}
        {supabase && (
          <>
            <button
              type="button"
              className="ml-auto flex size-11 items-center justify-center rounded-lg md:hidden"
              aria-expanded={open}
              aria-controls="menu"
              aria-label={open ? 'Close menu' : 'Open menu'}
              onClick={() => setOpen(!open)}
            >
              {open ? <X className="size-6" /> : <Menu className="size-6" />}
            </button>
            <nav
              id="menu"
              aria-label="Main"
              className={`w-full flex-col gap-1 py-2 md:flex md:w-auto md:flex-1 md:flex-row md:py-0 ${open ? 'flex' : 'hidden'}`}
            >
              {PAGES.map(([page, name]) => (
                <Link key={page} to={page} onGo={close} current={isHere(page)} className={look(page)}>
                  {name}
                </Link>
              ))}
              <span className="md:ml-auto">
                {user ? (
                  <Link to="/profile" onGo={close} current={isHere('/profile')} className={look('/profile')}>
                    <CircleUser className="size-5" aria-hidden />
                    Profile
                  </Link>
                ) : (
                  user === null && (
                    <Link to="/login" onGo={close} className="btn-quiet max-md:mt-1 max-md:w-full">
                      Log in
                    </Link>
                  )
                )}
              </span>
            </nav>
          </>
        )}
      </div>
    </header>
  );
}
