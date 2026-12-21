create table public.sf_comments (
 id uuid primary key default gen_random_uuid(),
 post uuid not null references public.savefile_posts(id) on delete cascade,
 author uuid not null default auth.uid() references auth.users on delete cascade,
 parent uuid, body text not null check (length(trim(body)) between 1 and 1500),
 byline text not null, avatar text, created_at timestamptz not null default now(),
 unique(id,post), foreign key(parent,post) references public.sf_comments(id,post) on delete cascade
);
create index sf_comment_page on public.sf_comments(post,created_at);
create index sf_comment_thread on public.sf_comments(parent,post);
create index sf_comment_user on public.sf_comments(author);
create function private.sf_byline() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.parent is not null and not exists(select 1 from public.sf_comments where id=new.parent and post=new.post and parent is null) then
 raise exception 'Reply to an existing thread';
 end if;
 select coalesce(nullif(username,''),display_name), avatar into new.byline,new.avatar from public.sf_profiles where id=auth.uid();
 new.byline:=coalesce(nullif(new.byline,''),'Member');
 return new;
end $$;
create trigger sf_credit before insert on public.sf_comments for each row execute function private.sf_byline();
create table public.sf_ideas (
 id uuid primary key default gen_random_uuid(),
 author uuid not null default auth.uid() references auth.users on delete cascade,
 kind text not null check(kind in ('Feature','Improvement','Bug')),
 body text not null check(length(trim(body)) between 1 and 2000),
 status text not null default 'Submitted' check(status in ('Submitted','Under review','Planned','Released','Closed')),
 created_at timestamptz not null default now()
);
create index sf_idea_owner on public.sf_ideas(author,created_at);
alter table public.sf_comments enable row level security;
alter table public.sf_ideas enable row level security;
revoke all on public.sf_ideas,public.sf_comments from public,anon,authenticated;
grant select,insert(post,parent,body),delete on public.sf_comments to authenticated;
grant select,insert(kind,body),update(status) on public.sf_ideas to authenticated;
create policy active on public.sf_comments as restrictive for all to authenticated using ((select private.sf_active()));
create policy active on public.sf_ideas as restrictive for all to authenticated using ((select private.sf_active()));
create policy reading on public.sf_comments for select to authenticated using (exists(select 1 from public.savefile_posts p where p.id=post and p.published));
create policy writing on public.sf_comments for insert to authenticated with check (author=(select auth.uid()) and exists(select 1 from public.savefile_posts p where p.id=post and p.published));
create policy moderation on public.sf_comments for delete to authenticated using ((select auth.uid()) in (author,'8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1'));
create policy tickets on public.sf_ideas for select to authenticated using ((select auth.uid()) in (author,'8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1'));
create policy submit on public.sf_ideas for insert to authenticated with check (author=(select auth.uid()));
create policy respond on public.sf_ideas for update to authenticated using ((select auth.uid())='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1');
