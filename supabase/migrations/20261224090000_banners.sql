create table public.sf_banners (
 member uuid not null default auth.uid() references auth.users(id) on delete cascade,
 slot text not null check(slot='dashboard' or slot ~ '^game:[a-zA-Z0-9_-]{1,100}$'),
 settings jsonb not null check(jsonb_typeof(settings)='object' and octet_length(settings::text)<=2000000),
 primary key(member,slot)
);
alter table public.sf_banners enable row level security;
revoke all on public.sf_banners from anon,public,authenticated;
grant select,insert,update,delete on public.sf_banners to authenticated;
create policy own_banner on public.sf_banners for all to authenticated
 using (member=(select auth.uid()) and (select private.sf_active()))
 with check (member=(select auth.uid()) and (select private.sf_active()));
