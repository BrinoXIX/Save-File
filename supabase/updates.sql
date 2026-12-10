-- Owner-authored announcements. Only explicitly published updates appear on a shared link.
create table public.savefile_updates (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 title text not null check(char_length(btrim(title)) between 1 and 160),
 content text not null check(char_length(btrim(content)) between 1 and 12000),
 category text not null default 'announcement' check(category in ('feature','improvement','fix','announcement')),
 product text not null default 'SaveFile' check(product in ('SaveFile','ScreenFile','Both')),
 version text not null default '' check(char_length(version)<=40),
 destination text not null default '' check(destination in ('','screenfile','games')),
 published boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index savefile_updates_owner_date on public.savefile_updates(user_id,created_at desc);
alter table public.savefile_updates enable row level security;
revoke all on public.savefile_updates from public,anon;
grant select,insert,update,delete on public.savefile_updates to authenticated;
create policy "Owner manages updates" on public.savefile_updates for all to authenticated
 using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
-- Intentional capability endpoint, matching the existing revocable share mechanism.
create function public.savefile_shared_updates(share_token uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'title',u.title,'content',u.content,
 'category',u.category,'product',u.product,'version',u.version,'destination',u.destination,
 'created_at',u.created_at,'updated_at',u.updated_at) order by u.created_at desc,u.id),'[]'::jsonb)
 from public.savefile_updates u join public.savefile_shares s on s.user_id=u.user_id
 where s.token=share_token and s.enabled and u.published;
$$;
revoke all on function public.savefile_shared_updates(uuid) from public;
grant execute on function public.savefile_shared_updates(uuid) to anon,authenticated;
