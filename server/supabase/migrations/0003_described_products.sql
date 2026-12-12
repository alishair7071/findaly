-- A product may have no website. Then the founder describes it, and the search starts from those words.
alter table public.products alter column website drop not null;
alter table public.products add column details jsonb;
alter table public.products add constraint products_website_or_details check (website is not null or details is not null);
