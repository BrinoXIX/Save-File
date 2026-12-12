create schema if not exists private;
create function private.sf_active() returns boolean language sql stable security definer set search_path='' as $$
select exists(select from auth.users where id=auth.uid() and (banned_until is null or banned_until<=now()) and deleted_at is null)
$$;
revoke all on function private.sf_active() from public;
grant usage on schema private to authenticated;
grant execute on function private.sf_active() to authenticated;
create table public.sf_profiles(id uuid primary key references auth.users on delete cascade, display_name text not null check(length(trim(display_name)) between 1 and 50),username text unique not null check(username ~ '^[a-z0-9_]{3,25}$'),avatar text not null default '' check(length(avatar)<500000 and (avatar='' or avatar like 'data:image/jpeg;base64,%')));
alter table public.sf_profiles enable row level security;
grant select,insert,update on public.sf_profiles to authenticated;
create policy personal on public.sf_profiles for all to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
drop policy "Owner manages posts" on public.savefile_posts;
create policy publisher on public.savefile_posts for all to authenticated using(user_id='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1' and (select auth.uid())='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1') with check(user_id='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1' and (select auth.uid())='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1');
create policy readers on public.savefile_posts for select to authenticated using(published and user_id='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1');
drop policy "Owner manages updates" on public.savefile_updates;
create policy publisher on public.savefile_updates for all to authenticated using(user_id='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1' and (select auth.uid())='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1') with check(user_id='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1' and (select auth.uid())='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1');
create policy readers on public.savefile_updates for select to authenticated using(published and user_id='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1');
create policy active on public.sf_profiles as restrictive for all to authenticated using((select private.sf_active())) with check((select private.sf_active()));
create policy active on public.savefile_games as restrictive for all to authenticated using((select private.sf_active())) with check((select private.sf_active()));
create policy active on public.savefile_posts as restrictive for all to authenticated using((select private.sf_active())) with check((select private.sf_active()));
create policy active on public.savefile_updates as restrictive for all to authenticated using((select private.sf_active())) with check((select private.sf_active()));
create policy active on public.savefile_shares as restrictive for all to authenticated using((select private.sf_active())) with check((select private.sf_active()));
create policy active on public.screenfile_titles as restrictive for all to authenticated using((select private.sf_active())) with check((select private.sf_active()));
