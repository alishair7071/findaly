-- Founders follow up on their messages, so each one has a status that they set themselves.
alter table public.messages add column status text not null default 'draft'
  check (status in ('draft', 'sent', 'replied'));

-- One message per customer. Writing another one replaces it.
drop index public.messages_customer_idx;
create unique index messages_customer_idx on public.messages (customer_id);

-- Filled in for the founder when a new search starts.
alter table public.founders add column website text not null default '';

-- A deleted search loses its customers, but still counts for the daily limit.
alter table public.searches add column deleted_at timestamptz;
