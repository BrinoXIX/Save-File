create table public.sf_pairs(
 id uuid primary key default gen_random_uuid(),
 sender uuid not null default auth.uid() references public.sf_people on delete cascade,
 recipient uuid not null references public.sf_people on delete cascade,
 accepted boolean not null default false,created_at timestamptz default now(), check(sender<>recipient));
create unique index pair_once on public.sf_pairs(least(sender,recipient),greatest(sender,recipient));
create index pair_in on public.sf_pairs(recipient);
create index pair_out on public.sf_pairs(sender);
create table public.sf_chat(
 id uuid primary key default gen_random_uuid(),pair uuid not null references public.sf_pairs on delete cascade,
 author uuid not null default auth.uid() references auth.users on delete cascade,
 body text not null check(length(trim(body)) between 1 and 2000),created_at timestamptz not null default now());
create index chat_index on public.sf_chat(pair,created_at);
create table public.sf_shows(member uuid primary key default auth.uid() references public.sf_people on delete cascade);
alter table public.sf_pairs enable row level security;
alter table public.sf_chat enable row level security;
alter table public.sf_shows enable row level security;
revoke all on public.sf_pairs,public.sf_chat,public.sf_shows from public,anon,authenticated;
grant select,insert(recipient),update(accepted),delete on public.sf_pairs to authenticated;
grant select,insert(pair,body),delete on public.sf_chat to authenticated;
grant select,insert(member),delete on public.sf_shows to authenticated;
create policy active on public.sf_pairs as restrictive to authenticated using((select private.sf_active()));
create policy participants on public.sf_pairs for select to authenticated using((select auth.uid()) in(sender,recipient));
create policy invite on public.sf_pairs for insert to authenticated with check(sender=auth.uid() and not accepted and exists(select 1 from public.sf_rules where connections));
create policy accept_invite on public.sf_pairs for update to authenticated using(recipient=auth.uid() and not accepted) with check(recipient=auth.uid() and accepted);
create policy remove_pair on public.sf_pairs for delete to authenticated using(auth.uid() in(sender,recipient));
create policy parties on public.sf_chat as restrictive to authenticated using((select private.sf_active()) and exists(select 1 from public.sf_pairs p where p.id=pair and p.accepted and auth.uid() in(p.sender,p.recipient)));
create policy read_pair on public.sf_chat for select to authenticated using(true);
create policy send on public.sf_chat for insert to authenticated with check(author=auth.uid());
create policy retract on public.sf_chat for delete to authenticated using(author=auth.uid());
create policy my_show on public.sf_shows to authenticated using(member=auth.uid() and private.sf_active());
create function public.circle_library(friend uuid) returns table(title text,poster text,kind text,status text,rating text)
language sql stable security definer set search_path='' as $$
 with allowed as (select 1 from public.sf_pairs p join public.sf_shows s on s.member=friend where p.accepted and auth.uid() in(p.sender,p.recipient) and friend in(p.sender,p.recipient) and auth.uid()<>friend and private.sf_active())
 select g.data->>'title',g.data->>'poster','game',g.data->>'status',g.data->>'rating' from public.savefile_games g,allowed where g.user_id=friend
 union all select t.title,t.poster,t.kind,t.status,t.rating::text from public.screenfile_titles t,allowed where t.user_id=friend
$$;
revoke all on function public.circle_library(uuid) from public,anon;
grant execute on function public.circle_library(uuid) to authenticated;
create function public.visit_receipt() returns jsonb language plpgsql security definer set search_path='' as $$
declare old_days int; n int;
begin
 perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
 select days into old_days from public.sf_visits where member=auth.uid();
 n:=public.club_visit();
 return jsonb_build_object('days',n,'earned',case when coalesce(old_days,0)<n then case when n%20=0 then 210 else 10 end else 0 end);
end $$;
revoke all on function public.visit_receipt() from public,anon;
grant execute on function public.visit_receipt() to authenticated;
