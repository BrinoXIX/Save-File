-- A list stores only routes to titles in its owner's libraries, never snapshots.
create table public.sf_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  entries text[] not null default '{}' check (cardinality(entries) <= 2000 and octet_length(entries::text) <= 160000),
  revision integer not null default 0,
  updated_at timestamptz not null default now()
);
create unique index sf_lists_by_owner on public.sf_lists (user_id, lower(btrim(name)));
alter table public.sf_lists enable row level security;
revoke all on table public.sf_lists from public, anon, authenticated;
grant select, insert, update, delete on table public.sf_lists to authenticated;
create policy "Active members manage only their own lists" on public.sf_lists
  for all to authenticated
  using ((select auth.uid()) = user_id and (select private.sf_active()))
  with check ((select auth.uid()) = user_id and (select private.sf_active()));
