-- Findaly schema. Founders read only their own rows (RLS).
-- All writes go through the Express backend, which uses the secret key.

create table public.founders (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  name text not null default '',
  company text not null default '',
  role text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  founder_id uuid not null references public.founders (id) on delete cascade,
  website text not null,
  name text not null default '',
  summary text not null default '',
  customer_types jsonb not null default '[]',
  existing_customers text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (founder_id, website)
);

create table public.searches (
  id uuid primary key default gen_random_uuid(),
  founder_id uuid not null references public.founders (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  status text not null default 'running' check (status in ('running', 'done', 'failed')),
  plan jsonb,
  steps jsonb not null default '[]',
  notes jsonb not null default '[]',
  usage jsonb not null default '{}',
  error text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index searches_founder_idx on public.searches (founder_id, created_at desc);
create index searches_product_idx on public.searches (product_id);

create table public.competitors (
  id uuid primary key default gen_random_uuid(),
  search_id uuid not null references public.searches (id) on delete cascade,
  founder_id uuid not null references public.founders (id) on delete cascade,
  name text not null,
  website text not null,
  description text not null default '',
  source_url text,
  removed boolean not null default false
);
create index competitors_search_idx on public.competitors (search_id);
create index competitors_founder_idx on public.competitors (founder_id);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  search_id uuid not null references public.searches (id) on delete cascade,
  founder_id uuid not null references public.founders (id) on delete cascade,
  kind text not null default 'company' check (kind in ('company', 'person')),
  name text not null,
  website text,
  sources text[] not null default '{}',
  proofs jsonb not null default '[]',
  status text not null default 'candidate' check (status in ('candidate', 'kept', 'rejected')),
  reject_reason text,
  research jsonb,
  score integer not null default 0,
  rank integer,
  created_at timestamptz not null default now()
);
create index customers_search_idx on public.customers (search_id, rank);
create index customers_founder_idx on public.customers (founder_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id) on delete cascade,
  founder_id uuid not null references public.founders (id) on delete cascade,
  kind text not null default 'email' check (kind in ('email', 'reply')),
  to_email text,
  subject text not null default '',
  body text not null,
  model text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index messages_customer_idx on public.messages (customer_id);
create index messages_founder_idx on public.messages (founder_id);

-- Totals only, no founder data: protects the shared Olostep credits.
create table public.daily_usage (
  day date primary key,
  searches integer not null default 0,
  credits integer not null default 0
);

alter table public.founders enable row level security;
alter table public.products enable row level security;
alter table public.searches enable row level security;
alter table public.competitors enable row level security;
alter table public.customers enable row level security;
alter table public.messages enable row level security;
alter table public.daily_usage enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant select on public.founders, public.products, public.searches,
  public.competitors, public.customers, public.messages to authenticated;
grant all on all tables in schema public to service_role;

create policy "own founder" on public.founders for select to authenticated
  using (id = (select auth.uid()));
create policy "own products" on public.products for select to authenticated
  using (founder_id = (select auth.uid()));
create policy "own searches" on public.searches for select to authenticated
  using (founder_id = (select auth.uid()));
create policy "own competitors" on public.competitors for select to authenticated
  using (founder_id = (select auth.uid()));
create policy "own customers" on public.customers for select to authenticated
  using (founder_id = (select auth.uid()));
create policy "own messages" on public.messages for select to authenticated
  using (founder_id = (select auth.uid()));

-- Every new login (email or Google) gets a founder profile.
create schema if not exists private;

create function private.create_founder() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.founders (id, email, name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function private.create_founder() from public;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.create_founder();

-- Adds to today's totals in one step, so parallel searches count correctly.
create function public.add_usage(p_searches integer, p_credits integer) returns void
language sql security invoker set search_path = ''
as $$
  insert into public.daily_usage (day, searches, credits)
  values ((now() at time zone 'utc')::date, p_searches, p_credits)
  on conflict (day) do update
    set searches = public.daily_usage.searches + excluded.searches,
        credits = public.daily_usage.credits + excluded.credits;
$$;
revoke all on function public.add_usage(integer, integer) from public, anon, authenticated;
grant execute on function public.add_usage(integer, integer) to service_role;
