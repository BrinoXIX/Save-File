create table public.sf_login_art (
 product text primary key check(product in ('savefile','screenfile')),
 image text not null check(length(image) between 24 and 700000 and image like 'data:image/jpeg;base64,%')
);
alter table public.sf_login_art enable row level security;
revoke all on public.sf_login_art from public, anon, authenticated;
grant select on public.sf_login_art to anon, authenticated;
grant insert,update,delete on public.sf_login_art to authenticated;
create policy visible on public.sf_login_art for select to anon, authenticated using(true);
create policy publisher on public.sf_login_art for all to authenticated using (
 (select auth.uid())='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1' and (select private.sf_active())
);
