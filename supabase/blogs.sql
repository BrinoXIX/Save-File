-- Run after sharing.sql. Posts stay private until explicitly published.
create table public.savefile_posts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 title text not null check (char_length(btrim(title)) between 1 and 160),
 image text not null default '' check (char_length(image)<=2048 and (image='' or image ~ '^https://[^[:space:]]+$')),
 content text not null check (char_length(btrim(content)) between 1 and 50000),
 published boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index savefile_posts_owner_date on public.savefile_posts(user_id,created_at desc);
alter table public.savefile_posts enable row level security;
revoke all on public.savefile_posts from public,anon;
grant select,insert,update,delete on public.savefile_posts to authenticated;
create policy "Owner manages posts" on public.savefile_posts for all to authenticated
 using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
-- Intentional public capability endpoint. A valid enabled share token is required;
-- only published posts are exposed, never user IDs or private drafts.
create function public.savefile_shared_posts(share_token uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'title',p.title,
 'image',p.image,'content',p.content,'created_at',p.created_at,'updated_at',p.updated_at)
 order by p.created_at desc,p.id),'[]'::jsonb)
 from public.savefile_posts p join public.savefile_shares s on s.user_id=p.user_id
 where s.token=share_token and s.enabled and p.published;
$$;
revoke all on function public.savefile_shared_posts(uuid) from public;
grant execute on function public.savefile_shared_posts(uuid) to anon,authenticated;
