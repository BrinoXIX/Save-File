-- Keep the original visit receipt and frame schedule. Store only personal bests.
create table private.archive_rewards (
 member uuid primary key references auth.users(id) on delete cascade,
 checked date not null,
 streak integer not null default 1,
 weeks integer not null default 0,
 games integer not null default 0,
 cinema integer not null default 0,
 finished integer not null default 0,
 rated integer not null default 0
);
alter table private.archive_rewards enable row level security;
revoke all on private.archive_rewards from public, anon, authenticated;

create function public.archive_rewards() returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 who uuid:=auth.uid();
 today date:=(now() at time zone 'Asia/Kolkata')::date;
 r private.archive_rewards;
 g integer; f integer; done integer; scores integer;
 points integer:=0; badges jsonb:='[]'::jsonb; task record;
begin
 if who is null or not private.sf_active() then raise exception 'Access denied'; end if;
 perform pg_advisory_xact_lock(hashtext(who::text));
 select count(*) filter(where game),count(*) filter(where not game),
        count(*) filter(where status='completed'),count(*) filter(where scored)
 into g,f,done,scores from (
  select true game,data->>'status' status,jsonb_typeof(data->'rating')='number' scored
  from public.savefile_games where user_id=who
  union all
  select false,status,rating is not null from public.screenfile_titles where user_id=who
 ) titles;
 insert into private.archive_rewards as a(member,checked,games,cinema,finished,rated)
 values(who,today,g,f,done,scores)
 on conflict(member) do update set
  checked=today,
  streak=case when a.checked=today then a.streak when a.checked=today-1 then a.streak+1 else 1 end,
  weeks=a.weeks+case when a.checked=today-1 and (a.streak+1)%7=0 then 1 else 0 end,
  games=greatest(a.games,g),cinema=greatest(a.cinema,f),
  finished=greatest(a.finished,done),rated=greatest(a.rated,scores)
 returning * into r;
 for task in select * from (values
  ('Game shelf',r.games,5,50),('Box office',r.cinema,5,50),
  ('Critic',r.rated,10,100),('End credits',r.finished,15,150),
  ('Double feature',least(r.games,r.cinema),20,200),
  ('Archivist',r.games+r.cinema,100,300)
 ) as missions(label,progress,goal,bonus) loop
  if task.progress>=task.goal then points:=points+task.bonus;end if;
  badges:=badges||jsonb_build_array(to_jsonb(task));
 end loop;
 return jsonb_build_object('streak',r.streak,'weeks',r.weeks,'bonus',points+r.weeks*70,'missions',badges);
end $$;
revoke all on function public.archive_rewards() from public,anon;
grant execute on function public.archive_rewards() to authenticated;
