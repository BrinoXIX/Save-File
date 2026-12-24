create table public.sf_site_logos(
 product text primary key check(product in ('savefile','screenfile')),
 image text not null check(length(image) between 30 and 260000 and image ~ '^data:image/(png|webp);base64,[A-Za-z0-9+/]+=*$')
);
alter table public.sf_site_logos enable row level security;
revoke all on public.sf_site_logos from public,anon,authenticated;
grant select on public.sf_site_logos to anon,authenticated;
grant insert,update,delete on public.sf_site_logos to authenticated;
create policy site_brand on public.sf_site_logos for select to anon,authenticated using(true);
create policy founder_brand on public.sf_site_logos for all to authenticated using(
 (select auth.uid())='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1' and (select private.sf_active())
);
-- Retain retired game records privately, close the old API.
revoke all on public.sf_tropical from authenticated,anon,public;
revoke execute on function public.tropical_play(text),public.tropical_board() from authenticated,anon,public;
