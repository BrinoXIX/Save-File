-- Nominate a title for one accepted friendship. Each participant controls their own vote.
create table public.sf_nights (
 id uuid primary key default gen_random_uuid(),
 pair uuid not null references public.sf_pairs on delete cascade,
 author uuid not null default auth.uid() references auth.users on delete cascade,
 title text not null check(char_length(btrim(title)) between 1 and 150),
 kind text not null check(kind in ('game','movie','tv')),
 created_at timestamptz not null default now()
);
create unique index sf_nights_title on public.sf_nights(pair,kind,lower(btrim(title)));
create table public.sf_ballots (
 nomination uuid not null references public.sf_nights on delete cascade,
 voter uuid not null default auth.uid() references auth.users on delete cascade,
 vote boolean not null,primary key(nomination,voter)
);
alter table public.sf_nights enable row level security;
alter table public.sf_ballots enable row level security;
revoke all on public.sf_nights,public.sf_ballots from public,anon,authenticated;
grant select,insert(pair,title,kind),delete on public.sf_nights to authenticated;
grant select,insert(nomination,vote),update(vote),delete on public.sf_ballots to authenticated;
create policy night_pair on public.sf_nights as restrictive for all to authenticated
 using ((select private.sf_active()) and exists(select 1 from public.sf_pairs p where p.id=pair and p.accepted and (select auth.uid()) in(p.sender,p.recipient)))
 with check ((select private.sf_active()) and exists(select 1 from public.sf_pairs p where p.id=pair and p.accepted and (select auth.uid()) in(p.sender,p.recipient)));
create policy night_read on public.sf_nights for select to authenticated using(true);
create policy night_add on public.sf_nights for insert to authenticated with check(author=(select auth.uid()));
create policy night_remove on public.sf_nights for delete to authenticated using(author=(select auth.uid()));
create policy ballot_pair on public.sf_ballots as restrictive for all to authenticated
 using(exists(select 1 from public.sf_nights n where n.id=nomination))
 with check(exists(select 1 from public.sf_nights n where n.id=nomination));
create policy ballot_read on public.sf_ballots for select to authenticated using(true);
create policy ballot_add on public.sf_ballots for insert to authenticated with check(voter=(select auth.uid()));
create policy ballot_change on public.sf_ballots for update to authenticated using(voter=(select auth.uid())) with check(voter=(select auth.uid()));
create policy ballot_remove on public.sf_ballots for delete to authenticated using(voter=(select auth.uid()));
