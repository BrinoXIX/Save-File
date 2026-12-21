create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create table public.sf_visits(
 member uuid primary key default auth.uid() references auth.users on delete cascade,
 last_day date not null, days int not null default 1
);
alter table public.sf_visits enable row level security;
revoke all on public.sf_visits from public,anon,authenticated;
create function public.club_visit() returns integer language plpgsql security definer set search_path='' as $$
declare today date:=(now() at time zone 'Asia/Kolkata')::date; n integer;
begin
 if auth.uid() is null or not private.sf_active() then raise exception 'Access denied';end if;
 insert into public.sf_visits(member,last_day) values(auth.uid(),today)
 on conflict(member) do update set days=sf_visits.days+(sf_visits.last_day<today)::int,last_day=today returning days into n;
 return n;
end $$;
revoke all on function public.club_visit() from public,anon;
grant execute on function public.club_visit() to authenticated;
create function public.member_faces(ids uuid[]) returns table(id uuid,avatar text,display_name text,username text)
language sql stable security definer set search_path='' as $$
 select p.id,p.avatar,p.display_name,p.username from public.sf_profiles p where p.id=any(ids)
 and auth.uid()='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1' and private.sf_active() limit 30
$$;
revoke all on function public.member_faces(uuid[]) from public,anon;
grant execute on function public.member_faces(uuid[]) to authenticated;

create table public.sf_devices(
 endpoint text primary key check(length(endpoint)<2048 and endpoint ~ '^https://(fcm[.]googleapis[.]com|web[.]push[.]apple[.]com|updates[.]push[.]services[.]mozilla[.]com)/'),
 member uuid not null default auth.uid() references auth.users on delete cascade,
 keys jsonb not null check(length(keys::text)<600 and keys ?& array['p256dh','auth']),
 hours smallint not null check(hours in(1,2)), last_sent timestamptz not null default now()
);
create index device_owner on public.sf_devices(member);
alter table public.sf_devices enable row level security;
revoke all on public.sf_devices from public,anon,authenticated;
grant select,delete,insert(endpoint,keys,hours),update(endpoint,keys,hours) on public.sf_devices to authenticated;
grant all on public.sf_devices to service_role;
create policy my_device on public.sf_devices for all to authenticated using(member=(select auth.uid()) and (select private.sf_active()));
create table public.sf_dispatch(id int primary key check(id=1),token text not null default gen_random_uuid()::text, pub text,secret text);
alter table public.sf_dispatch enable row level security;
revoke all on public.sf_dispatch from public,anon,authenticated;
grant select,update on public.sf_dispatch to service_role;
insert into public.sf_dispatch(id) values(1);
create function public.push_public_key() returns text language sql stable security definer set search_path='' as $$select pub from public.sf_dispatch where id=1$$;
revoke all on function public.push_public_key() from public,anon;
grant execute on function public.push_public_key() to authenticated;
create function private.club_tick() returns bigint language sql set search_path='' as $$
 select net.http_post(url:='https://wsdjsckxtfaheziambuq.supabase.co/functions/v1/club-push',headers:=jsonb_build_object('Content-Type','application/json','x-dispatch',token),body:='{}'::jsonb,timeout_milliseconds:=30000)
 from public.sf_dispatch where id=1
$$;
revoke all on function private.club_tick() from public,anon,authenticated;
select cron.schedule('sf-club-push','*/5 * * * *','select private.club_tick() where exists (select 1 from public.sf_devices where last_sent+hours*interval ''1 hour''<=now())');
