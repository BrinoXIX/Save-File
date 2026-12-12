create table public.sf_captures(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 game uuid references public.savefile_games(id) on delete cascade,
 film uuid references public.screenfile_titles(id) on delete cascade,
 slot smallint not null check(slot between 1 and 6),
 image text not null check(length(image) between 30 and 850000 and image like 'data:image/jpeg;base64,%'),
 check(num_nonnulls(game,film)=1),
 unique(game,slot),unique(film,slot)
);
create index sf_captures_owner on public.sf_captures(user_id);
alter table public.sf_captures enable row level security;
revoke all on public.sf_captures from anon, authenticated;
grant select,insert,delete on public.sf_captures to authenticated;
create policy personal_captures on public.sf_captures for all to authenticated
 using(user_id=(select auth.uid()) and (select private.sf_active()))
 with check(user_id=(select auth.uid()) and (select private.sf_active()) and
 (exists(select from public.savefile_games g where g.id=game and g.user_id=(select auth.uid()))
 or exists(select from public.screenfile_titles t where t.id=film and t.user_id=(select auth.uid()))));
