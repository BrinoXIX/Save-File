-- Keep retired libraries and private media intact. Remove client access to retired tables.
revoke all on public.sf_tracks, public.sf_wall, public.sf_threads, public.sf_marks, public.savefile_posts, public.sf_comments from public, anon, authenticated;

create table public.sf_titles (
 source text primary key check(length(source) between 4 and 512 and source ~ '^(game|movie|tv):([0-9]+|manual:.+)$'),
 label text not null check(length(label) between 1 and 300),
 overrides jsonb not null default '{}' check(jsonb_typeof(overrides)='object' and length(overrides::text)<=40000),
 links jsonb not null default '[]' check(jsonb_typeof(links)='array' and jsonb_array_length(links)<=100 and length(links::text)<=480000),
 hidden text[] not null default '{}' check(hidden <@ array['related','dlc','editions','series']),
 updated_at timestamptz not null default now()
);
alter table public.sf_titles enable row level security;
revoke all on public.sf_titles from public,anon,authenticated;
grant select,insert,update,delete on public.sf_titles to authenticated;
create policy members_read on public.sf_titles for select to authenticated using ((select private.sf_active()));
do $$
declare guard text := $g$((select auth.uid())='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1' and (select private.sf_active()))$g$;
begin
 execute 'create policy owner_add on public.sf_titles for insert to authenticated with check '||guard;
 execute 'create policy owner_edit on public.sf_titles for update to authenticated using '||guard||' with check '||guard;
 execute 'create policy owner_remove on public.sf_titles for delete to authenticated using '||guard;
end $$;

create table public.sf_title_reviews (
 id uuid primary key default gen_random_uuid(),
 source text not null check(length(source) between 4 and 512 and source ~ '^(game|movie|tv):([0-9]+|manual:.+)$'),
 author uuid not null default auth.uid() references auth.users(id) on delete cascade,
 rating smallint not null check(rating between 1 and 5),
 edition text not null default '' check(length(edition)<=300),
 body text not null check(length(btrim(body)) between 1 and 3000),
 byline text not null, avatar text not null,
 created_at timestamptz not null default now(),
 unique(source,author)
);
create index sf_title_reviews_author on public.sf_title_reviews(author);
alter table public.sf_title_reviews enable row level security;
revoke all on public.sf_title_reviews from public,anon,authenticated;
grant select,delete,insert(source,rating,edition,body),update(rating,edition,body) on public.sf_title_reviews to authenticated;
create trigger sf_review_name before insert on public.sf_title_reviews for each row execute function private.sf_member_label();
create policy members_read on public.sf_title_reviews for select to authenticated using ((select private.sf_active()));
create policy members_write on public.sf_title_reviews for insert to authenticated with check (author=(select auth.uid()) and (select private.sf_active()));
create policy members_edit on public.sf_title_reviews for update to authenticated using (author=(select auth.uid()) and (select private.sf_active())) with check (author=(select auth.uid()) and (select private.sf_active()));
create policy members_delete on public.sf_title_reviews for delete to authenticated using ((author=(select auth.uid()) or (select auth.uid())='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1') and (select private.sf_active()));
