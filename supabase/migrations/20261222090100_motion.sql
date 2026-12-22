alter table public.sf_visits add column effect int not null default 0;
create function public.motion_avatar(choice int default null) returns int language plpgsql security definer set search_path='' as $$
begin
 if choice is not null then
 update public.sf_visits set effect=choice where member=auth.uid() and choice between 0 and 6 and (choice=0 or days>=1+(choice-1)*4) and private.sf_active();
 if not found then raise exception 'Avatar locked'; end if;
 end if;
 return coalesce((select effect from public.sf_visits where member=auth.uid()),0);
end $$;
revoke all on function public.motion_avatar(int) from public,anon;
grant execute on function public.motion_avatar(int) to authenticated;
