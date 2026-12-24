create table public.sf_tropical (
 member uuid primary key default auth.uid() references auth.users on delete cascade,
 coins int not null default 0 check(coins>=0), served int not null default 0,
 best int not null default 0, started timestamptz, streak int not null default 0,
 last_tip timestamptz, recipes jsonb not null default '{}'::jsonb
 check(jsonb_typeof(recipes)='object' and octet_length(recipes::text)<=16000)
);
alter table public.sf_tropical enable row level security;
revoke all on public.sf_tropical from anon,public,authenticated;
grant select,update(recipes) on public.sf_tropical to authenticated;
create policy tropical_self on public.sf_tropical to authenticated
 using(member=(select auth.uid()) and (select private.sf_active()))
 with check(member=(select auth.uid()) and (select private.sf_active()));
create function public.tropical_play(action text) returns public.sf_tropical
language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); r public.sf_tropical; n int;
begin
 if who is null or not private.sf_active() then raise exception 'Sign in again'; end if;
 insert into public.sf_tropical(member) values(who) on conflict do nothing;
 select * into r from public.sf_tropical where member=who for update;
 if action='start' then
  update public.sf_tropical set started=now(),streak=0 where member=who returning * into r;
 elsif action in ('shift','rush','mocktail') then
  if r.last_tip>now()-interval '1 second' then raise exception 'Please wait a moment';end if;
  if action='rush' and (r.started is null or r.started<now()-interval '181 seconds') then raise exception 'Rush hour ended';end if;
  n:=case when action='rush' then r.streak+1 else 0 end;
  update public.sf_tropical set served=served+1,last_tip=now(),coins=coins+case when action='rush' then 15 else 10 end,streak=n,best=greatest(best,n),started=case when action='rush' then started end where member=who returning * into r;
 elsif action is distinct from 'load' then raise exception 'Invalid mode';
 end if;
 return r;
end $$;
create function public.tropical_board() returns table(player text,score int)
language sql stable security definer set search_path='' as $$
 select case when t.member=auth.uid() then 'You' else '@'||p.handle end,t.best
 from public.sf_tropical t left join public.sf_people p on p.id=t.member
 where private.sf_active() and (t.member=auth.uid() or exists(
 select from public.sf_pairs f where f.accepted and auth.uid() in(f.sender,f.recipient) and t.member in(f.sender,f.recipient)))
 order by t.best desc,1 limit 100
$$;
revoke all on function public.tropical_play(text),public.tropical_board() from public,anon;
grant execute on function public.tropical_play(text),public.tropical_board() to authenticated;
