-- Allow access only after the founder authorizes the verified email.
create table public.sf_invites(
 email text primary key check(email=lower(trim(email)) and email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' and length(email)<=254),
 member uuid unique references auth.users on delete cascade,
 created_at timestamptz not null default now()
);
alter table public.sf_invites enable row level security;
revoke all on public.sf_invites from public,anon,authenticated;
grant select,insert(email),delete on public.sf_invites to authenticated;
create policy founder_only on public.sf_invites to authenticated
 using ((select auth.uid())='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1' and (select private.sf_active()))
 with check ((select auth.uid())='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1' and (select private.sf_active()));

create or replace function private.sf_active() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from auth.users u where u.id=auth.uid() and (u.banned_until is null or u.banned_until<=now()) and u.deleted_at is null
 and (u.id='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1' or (u.email_confirmed_at is not null and exists(select from public.sf_invites i where i.member=u.id and i.email=lower(u.email)))))
$$;
create function public.sf_access() returns boolean language sql stable security invoker set search_path='' as $$select private.sf_active()$$;
revoke all on function public.sf_access() from public,anon;
grant execute on function public.sf_access() to authenticated;

create function private.sf_invite_change() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' then
   select id into new.member from auth.users where lower(email)=new.email and deleted_at is null;
   if new.member='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1' then raise exception 'Founder already has access';end if;
   update public.sf_devices set last_sent=now() where member=new.member and last_sent='infinity';
   return new;
 end if;
 update public.sf_devices set last_sent='infinity' where member=old.member;
 return old;
end $$;
create trigger sf_invite_change before insert or delete on public.sf_invites for each row execute function private.sf_invite_change();
create function private.sf_new_user() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update public.sf_invites set member=new.id where email=lower(new.email) and member is null;
 if not found then raise exception 'Invitation required';end if;
 return new;
end $$;
create trigger sf_invite_required after insert on auth.users for each row execute function private.sf_new_user();
revoke all on function private.sf_new_user(),private.sf_invite_change() from public,anon,authenticated;
update public.sf_devices set last_sent='infinity' where member<>'8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1';
-- Retire public sharing, reward claims and background price checks. Keep existing data.
revoke execute on function public.savefile_shared_collection(uuid),public.savefile_shared_posts(uuid),public.savefile_shared_updates(uuid),public.archive_rewards(),public.visit_receipt(),public.club_visit(),public.motion_avatar(integer),public.tropical_play(text),public.tropical_board() from public,anon,authenticated;
revoke all on public.sf_prices,public.sf_radar,public.sf_visits,public.sf_feed_actions,public.savefile_shares from anon,authenticated;
do $$ begin
 if to_regclass('cron.job') is not null then
  perform cron.alter_job(job_id:=jobid,active:=false) from cron.job where jobname='sf-steam-india';
 end if;
end $$;

create table public.sf_tracks(
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 track text check(length(track) between 1 and 48),
 title text not null check(length(title) between 1 and 400),
 artist text not null check(length(artist) between 1 and 400),
 album text not null default '' check(length(album)<=500),
 art text not null default '' check(art='' or art ~ '^https://[[:alnum:]-]+[.]mzstatic[.]com/'),
 link text not null default '' check(link='' or link ~ '^https://(music|itunes)[.]apple[.]com/'),
 favourite boolean not null default false,
 listened date not null default current_date,created_at timestamptz not null default now(),
 primary key(user_id,track)
);
create policy own_records on public.sf_tracks to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create table public.sf_wall(
 id uuid primary key default gen_random_uuid(),author uuid not null default auth.uid() references auth.users on delete cascade,
 body text not null check(length(trim(body)) between 1 and 3500),
 image text not null default '' check(image='' or (length(image)<=700000 and image ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$')),
 created_at timestamptz not null default now()
);
create table public.sf_threads(
 id uuid primary key default gen_random_uuid(),post uuid not null references public.sf_wall on delete cascade,
 author uuid not null default auth.uid() references auth.users on delete cascade,
 body text not null check(length(trim(body)) between 1 and 1500),parent uuid,
 created_at timestamptz not null default now(),unique(post,id),
 foreign key(post,parent) references public.sf_threads(post,id) on delete cascade
);
create index sf_wall_date on public.sf_wall(created_at desc);
create index sf_thread_post on public.sf_threads(post,created_at);
create table public.sf_marks(
 post uuid references public.sf_wall on delete cascade,actor uuid default auth.uid() references auth.users on delete cascade,
 kind text check(kind in ('like','save')),primary key(post,actor,kind)
);
create policy visible_marks on public.sf_marks for select to authenticated using (kind='like' or actor=(select auth.uid()));
create policy add_mark on public.sf_marks for insert to authenticated with check(actor=(select auth.uid()));
create policy remove_mark on public.sf_marks for delete to authenticated using(actor=(select auth.uid()));
revoke all on public.sf_wall,public.sf_marks,public.sf_threads,public.sf_tracks from public,anon,authenticated;
grant select,insert,delete,update(favourite,listened) on public.sf_tracks to authenticated;
grant select,insert(body,image),update(body),delete on public.sf_wall to authenticated;
grant select,insert(body,post,parent),update(body),delete on public.sf_threads to authenticated;
grant select,insert(post,kind),delete on public.sf_marks to authenticated;
do $$
declare t text;
begin
 foreach t in array array['sf_wall','sf_threads'] loop
 execute format('create policy read_club on public.%I for select to authenticated using(true)',t);
 execute format('create policy write_own on public.%I for insert to authenticated with check(author=(select auth.uid()))',t);
 execute format('create policy edit_own on public.%I for update to authenticated using(author=(select auth.uid())) with check(author=(select auth.uid()))',t);
 execute format('create policy delete_own on public.%I for delete to authenticated using(author=(select auth.uid()) or (select auth.uid())=''8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1'')',t);
 end loop;
 for t in select tablename from pg_tables where schemaname='public' and (tablename like 'sf\_%' or tablename like 'savefile\_%' or tablename='screenfile_titles') and tablename not in ('sf_invites','sf_login_art','sf_site_logos') loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon,public',t);
 execute format('create policy private_circle on public.%I as restrictive to authenticated using((select private.sf_active())) with check((select private.sf_active()))',t);
 end loop;
end $$;
alter table public.sf_wall add byline text not null default 'Member',add avatar text not null default '';
alter table public.sf_threads add byline text not null default 'Member',add avatar text not null default '';
create function private.sf_member_label() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if tg_table_name='sf_threads' then
  if new.parent is not null and not exists (select from public.sf_threads where id=new.parent and post=new.post and parent is null) then raise exception 'Reply to an existing thread';end if;
 end if;
 select coalesce(nullif(username,''),display_name),avatar into new.byline,new.avatar from public.sf_profiles where id=auth.uid();
 new.byline:=coalesce(nullif(new.byline,''),'Member');new.avatar:=coalesce(new.avatar,'');
 return new;
end $$;
create trigger sf_post_label before insert on public.sf_wall for each row execute function private.sf_member_label();
create trigger sf_reply_label before insert on public.sf_threads for each row execute function private.sf_member_label();
-- Snapshot existing accepted friendships once. Later friend requests do not grant access.
insert into public.sf_invites(email)
select distinct lower(u.email) from public.sf_pairs p join auth.users u on u.id in (p.sender,p.recipient)
where p.accepted and '8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1' in (p.sender,p.recipient)
and u.id<>'8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1' and u.deleted_at is null and u.email is not null on conflict do nothing;
