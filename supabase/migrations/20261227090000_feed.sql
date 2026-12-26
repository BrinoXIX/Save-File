-- Public feed sources keep their existing visibility policies. Votes and saves are per member.
create table public.sf_feed_actions (
  member uuid references auth.users on delete cascade default auth.uid(),
  source text check (source in ('entry','post','update')),
  item uuid,
  action text not null check (action in ('up','down','save')),
  category text generated always as (case when action='save' then 'save' else 'vote' end) stored,
  primary key(member,source,item,category)
);
create index sf_feed_subject on public.sf_feed_actions(source,item);
alter table public.sf_feed_actions enable row level security;
revoke all on public.sf_feed_actions from public,anon,authenticated;
grant select,insert(source,item,action),update(action),delete on public.sf_feed_actions to authenticated;
create policy own_activity on public.sf_feed_actions to authenticated
using (member=(select auth.uid()) and (select private.sf_active()))
with check (member=(select auth.uid()) and (select private.sf_active()) and case source
 when 'entry' then exists(select from public.sf_entries where id=item)
 when 'post' then exists(select from public.savefile_posts where id=item and published)
 when 'update' then exists(select from public.savefile_updates where id=item and published)
 else false end);
create function private.sf_scores() returns table(source text,item uuid,score bigint)
 language sql stable security definer set search_path='' as $$
 select a.source,a.item,sum(case a.action when 'up' then 1 else -1 end)
 from public.sf_feed_actions a
 where a.category='vote' and (select private.sf_active()) and case a.source
 when 'entry' then exists(select from public.sf_entries e where e.id=a.item)
 when 'post' then exists(select from public.savefile_posts p where p.id=a.item and p.published)
 when 'update' then exists(select from public.savefile_updates u where u.id=a.item and u.published)
 else false end
 group by a.source,a.item
$$;
create function public.sf_feed_scores() returns table(source text,item uuid,score bigint)
 language sql stable security invoker set search_path='' as $$select * from private.sf_scores()$$;
revoke all on function private.sf_scores(),public.sf_feed_scores() from public,anon;
grant execute on function private.sf_scores(),public.sf_feed_scores() to authenticated;
