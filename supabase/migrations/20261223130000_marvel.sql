create table public.sf_marvel (
 id uuid primary key default gen_random_uuid(),
 member uuid not null default auth.uid() references auth.users(id) on delete cascade,
 kind text not null check(kind in ('Hero','Movie','Series')),
 title text not null check(length(btrim(title)) between 1 and 120),
 info text not null default '' check(length(info)<=2000),
 image text not null default '' check(length(image)<=400000 and (image='' or image like 'https://%' or image like 'data:image/webp;base64,%' or image like 'data:image/png;base64,%')),
 favorite boolean not null default false,
 created_at timestamptz not null default now()
);
create index sf_marvel_shelf on public.sf_marvel(member,created_at desc);
alter table public.sf_marvel enable row level security;
revoke all on public.sf_marvel from anon,public,authenticated;
grant select,delete,insert(kind,title,info,image,favorite),update(kind,title,info,image,favorite) on public.sf_marvel to authenticated;
create policy own_collection on public.sf_marvel for all to authenticated
 using (member=(select auth.uid()) and (select private.sf_active())) with check (member=(select auth.uid()) and (select private.sf_active()));
