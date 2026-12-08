alter table public.savefile_games add constraint game_review check (not (data ? 'review') or (jsonb_typeof(data->'review')='string' and char_length(data->>'review')<=10000)) not valid;
create or replace function public.savefile_shared_collection(share_token uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
 'games',coalesce((select jsonb_agg(jsonb_build_object(
 'id',g.id,'title',g.data->'title','poster',g.data->'poster',
 'developer',g.data->'developer','release',g.data->'release','genre',g.data->'genre',
 'synopsis',g.data->'synopsis','status',g.data->'status','rating',g.data->'rating','review',coalesce(g.data->'review','""'::jsonb)
 ) order by g.updated_at desc,g.id) from public.savefile_games g where g.user_id=s.user_id),'[]'::jsonb),
 'banner',jsonb_build_object('gameId',u.raw_user_meta_data->'savefile_banner'->'gameId',
 'logo',u.raw_user_meta_data->'savefile_banner'->'logo'))
 from public.savefile_shares s join auth.users u on u.id=s.user_id
 where s.token=share_token and s.enabled;
$$;
revoke all on function public.savefile_shared_collection(uuid) from public;
grant execute on function public.savefile_shared_collection(uuid) to anon,authenticated;
