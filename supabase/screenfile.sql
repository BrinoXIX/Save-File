-- ScreenFile is a separate collection using the existing SaveFile account.
create table public.screenfile_titles (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 tmdb_id bigint check(tmdb_id>0),
 kind text not null check(kind in ('movie','tv')),
 title text not null check(char_length(btrim(title)) between 1 and 200),
 poster text not null default '' check(char_length(poster)<=2048 and (poster='' or poster ~ '^https://[^[:space:]]+$')),
 backdrop text not null default '' check(char_length(backdrop)<=2048 and (backdrop='' or backdrop ~ '^https://[^[:space:]]+$')),
 logo text not null default '' check(char_length(logo)<=2048 and (logo='' or logo ~ '^https://[^[:space:]]+$')),
 release text not null default '' check(char_length(release)<=10),
 genres text not null default '' check(char_length(genres)<=1000),
 credits text not null default '' check(char_length(credits)<=2000),
 synopsis text not null default '' check(char_length(synopsis)<=20000),
 review text not null default '' check(char_length(review)<=20000),
 status text not null default 'watchlist' check(status in ('watchlist','watching','completed','hold')),
 rating numeric check(rating between 0 and 10),
 season integer not null default 1 check(season between 1 and 1000),
 episode integer not null default 1 check(episode between 1 and 10000),
 updated_at timestamptz not null default now(),
 unique(user_id,kind,tmdb_id)
);
create index screenfile_owner_updated on public.screenfile_titles(user_id,updated_at desc);
alter table public.screenfile_titles enable row level security;
revoke all on public.screenfile_titles from public,anon;
grant select,insert,update,delete on public.screenfile_titles to authenticated;
create policy "Owner manages screen collection" on public.screenfile_titles for all to authenticated
 using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
