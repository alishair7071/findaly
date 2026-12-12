-- Searches that are still running, and guest searches for one day. Every server can read them, so a search
-- survives when the next request reaches another server. A founder's finished search moves to the other tables.
create table public.live_runs (
  id uuid primary key,
  founder_id uuid references public.founders (id) on delete cascade,
  -- A one-way code of the guest's address, only for the daily limit.
  guest text,
  status text not null check (status in ('running', 'done', 'failed')),
  run jsonb not null,
  created_at timestamptz not null default now()
);
create index live_runs_founder_idx on public.live_runs (founder_id);
create index live_runs_guest_idx on public.live_runs (guest, created_at);

-- Only the server reads and writes it.
alter table public.live_runs enable row level security;
revoke all on public.live_runs from anon, authenticated;
grant all on public.live_runs to service_role;
