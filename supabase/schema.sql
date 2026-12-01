-- Run once in a NEW Supabase project: SQL Editor > New query > Run.
-- Do not replace an existing table with this script.
create table public.savefile_games (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  constraint game_object check (jsonb_typeof(data) = 'object'),
  constraint game_required check (data ?& array['id','title','poster','developer','release','genre','synopsis','status','rating']),
  constraint game_id check (jsonb_typeof(data->'id')='string' and data->>'id'=id::text),
  constraint game_title check (jsonb_typeof(data->'title')='string' and char_length(trim(data->>'title')) between 1 and 200),
  constraint game_status check (data->>'status' in ('playing','completed','hold') and jsonb_typeof(data->'status')='string'),
  constraint game_rating check (case when data->'rating'='null'::jsonb then true when jsonb_typeof(data->'rating')='number' then (data->>'rating')::numeric between 0 and 10 else false end),
  constraint game_poster check (jsonb_typeof(data->'poster')='string' and char_length(data->>'poster')<=10000 and (data->>'poster'='' or data->>'poster' ~* '^https?://')),
  constraint game_developer check (jsonb_typeof(data->'developer')='string' and char_length(data->>'developer')<=10000),
  constraint game_release check (jsonb_typeof(data->'release')='string' and (data->>'release'='' or data->>'release' ~ '^\d{4}-\d{2}-\d{2}$')),
  constraint game_genre check (jsonb_typeof(data->'genre')='string' and char_length(data->>'genre')<=10000),
  constraint game_synopsis check (jsonb_typeof(data->'synopsis')='string' and char_length(data->>'synopsis')<=10000),
  constraint game_rawg check (not (data ? 'rawgId') or (jsonb_typeof(data->'rawgId')='number' and data->>'rawgId' ~ '^[1-9][0-9]*$')),
  constraint game_size check (octet_length(data::text)<=100000)
);
create index savefile_games_owner on public.savefile_games(user_id,updated_at desc);
create unique index savefile_unique_rawg on public.savefile_games(user_id,(data->>'rawgId')) where data ? 'rawgId';
alter table public.savefile_games enable row level security;
revoke all on public.savefile_games from anon;
grant select,insert,update,delete on public.savefile_games to authenticated;
create policy "Read own games" on public.savefile_games for select to authenticated using ((select auth.uid())=user_id);
create policy "Insert own games" on public.savefile_games for insert to authenticated with check ((select auth.uid())=user_id);
create policy "Update own games" on public.savefile_games for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy "Delete own games" on public.savefile_games for delete to authenticated using ((select auth.uid())=user_id);
create function public.savefile_touch_updated() returns trigger language plpgsql set search_path='' as $$begin new.updated_at=now(); return new; end;$$;
create trigger savefile_touch before update on public.savefile_games for each row execute function public.savefile_touch_updated();
-- Realtime sends changes only to authorized subscribers. Delete events contain IDs;
-- clients reload their own RLS-filtered collection on each change.
alter publication supabase_realtime add table public.savefile_games;
