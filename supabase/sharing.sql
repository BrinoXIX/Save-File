-- Share tokens grant read-only access to an explicitly shared collection.
-- Base games and account data retain their existing private permissions.
create table public.savefile_shares (
 user_id uuid primary key references auth.users(id) on delete cascade,
 token uuid not null unique default gen_random_uuid(),
 enabled boolean not null default true
);
alter table public.savefile_shares enable row level security;
revoke all on public.savefile_shares from public,anon;
grant select,insert,update,delete on public.savefile_shares to authenticated;
create policy "Owner manages share" on public.savefile_shares for all to authenticated
 using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
-- Intentional capability endpoint: possession of the random token permits only
-- this allowlisted read. No table enumeration, auth details or writes are exposed.
create function public.savefile_shared_collection(share_token uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
 'games',coalesce((select jsonb_agg(jsonb_build_object(
 'id',g.id,'title',g.data->'title','poster',g.data->'poster',
 'developer',g.data->'developer','release',g.data->'release','genre',g.data->'genre',
 'synopsis',g.data->'synopsis','status',g.data->'status','rating',g.data->'rating'
 ) order by g.updated_at desc,g.id) from public.savefile_games g where g.user_id=s.user_id),'[]'::jsonb),
 'banner',jsonb_build_object('gameId',u.raw_user_meta_data->'savefile_banner'->'gameId',
 'logo',u.raw_user_meta_data->'savefile_banner'->'logo'))
 from public.savefile_shares s join auth.users u on u.id=s.user_id
 where s.token=share_token and s.enabled;
$$;
revoke all on function public.savefile_shared_collection(uuid) from public;
grant execute on function public.savefile_shared_collection(uuid) to anon,authenticated;
