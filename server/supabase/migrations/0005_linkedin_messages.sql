-- A message can also be a short note for LinkedIn.
alter table public.messages drop constraint messages_kind_check;
alter table public.messages add constraint messages_kind_check check (kind in ('email', 'reply', 'linkedin'));
