-- Personal reminders. All Steam amounts are integer paise.
create table public.sf_radar (
 user_id uuid default auth.uid() references auth.users on delete cascade,
 kind text check(kind in ('game','tv','movie')),
 id bigint check(id between 1 and 9999999999),
 title text not null check(char_length(title) between 1 and 400),
 release_date date not null,
 poster text check(length(poster)<1500 and (poster='' or poster like 'https://%')),
 created_at timestamptz not null default now(),
 primary key(user_id,kind,id)
);
create table public.sf_prices (
 user_id uuid default auth.uid() references auth.users on delete cascade,
 id bigint check(id between 1 and 4294967295),
 title text not null check(char_length(title) between 1 and 400),
 target integer not null check(target between 0 and 100000000),
 current_price integer check(current_price>=0),
 lowest integer check(lowest>=0),
 checked_at timestamptz,
 alert_at timestamptz,
 primary key(user_id,id)
);
alter table public.sf_prices enable row level security;
alter table public.sf_radar enable row level security;
revoke all on public.sf_prices,public.sf_radar from public,anon,authenticated;
grant select,delete,insert(id,title,target),update(target) on public.sf_prices to authenticated;
grant select,delete,insert(id,title,kind,release_date,poster) on public.sf_radar to authenticated;
create policy price_owner on public.sf_prices to authenticated
 using ((select private.sf_active()) and user_id=(select auth.uid()))
 with check ((select private.sf_active()) and user_id=(select auth.uid()));
create policy radar_owner on public.sf_radar to authenticated
 using ((select private.sf_active()) and user_id=(select auth.uid()))
 with check ((select private.sf_active()) and user_id=(select auth.uid()));
create function private.sf_price_hit() returns trigger language plpgsql set search_path='' as $$
begin
 if new.current_price<=new.target then new.alert_at:=coalesce(old.alert_at,now());
 else new.alert_at:=null; end if;
 return new;
end $$;
create trigger price_hit before update on public.sf_prices for each row execute function private.sf_price_hit();

-- Hide a friend's ballot until the viewer has voted on that nomination.
create function private.sf_voted(n uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.sf_ballots where nomination=n and voter=(select auth.uid()))
$$;
revoke all on function private.sf_voted(uuid) from public,anon;
grant execute on function private.sf_voted(uuid) to authenticated;
alter policy ballot_read on public.sf_ballots using(voter=(select auth.uid()) or private.sf_voted(nomination));

-- Scheduled worker. Deduplicate games across users. Never send account or target data.
create table private.sf_steam_queue (
 app bigint primary key, request_id bigint, attempted timestamptz not null
);
revoke all on private.sf_steam_queue from public,anon,authenticated;
create index sf_prices_check on public.sf_prices(checked_at,id);
create function private.sf_steam_tick() returns void language plpgsql set search_path='' as $$
declare r record; price jsonb; amount integer;
begin
 if not pg_try_advisory_xact_lock(12261800) then return; end if;
 for r in select q.app,h.status_code,h.content from private.sf_steam_queue q
 left join net._http_response h on h.id=q.request_id
 where q.request_id is not null and (h.id is not null or q.attempted<now()-interval '5 minutes')
 loop
   update private.sf_steam_queue set request_id=null where app=r.app;
   if r.status_code=200 then
     begin
       price:=r.content::jsonb #> array[r.app::text,'data','price_overview'];
       if price->>'currency'='INR' and price->>'final' ~ '^[0-9]{1,9}$' then
         amount:=(price->>'final')::int;
         update public.sf_prices set current_price=amount,lowest=least(lowest,amount),checked_at=now() where id=r.app;
       end if;
     exception when invalid_text_representation then continue;
     end;
   end if;
 end loop;
 delete from private.sf_steam_queue where request_id is null and attempted<now()-interval '1 hour';
 for r in select p.id from public.sf_prices p
 where (p.checked_at is null or p.checked_at < now()-interval '6 hours')
 and not exists(select from private.sf_steam_queue where app=p.id)
 group by p.id order by min(p.checked_at) nulls first,p.id limit 6
 loop
  insert into private.sf_steam_queue values(r.id,net.http_get(
    url:='https://store.steampowered.com/api/appdetails?appids='||r.id::text||'&cc=in&filters=price_overview',
    timeout_milliseconds:=9000),now());
 end loop;
end $$;
revoke all on function private.sf_steam_tick() from public,anon,authenticated;
select cron.schedule('sf-steam-india','*/2 * * * *','select private.sf_steam_tick()');
