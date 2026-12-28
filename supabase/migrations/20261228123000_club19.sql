-- Keep the original envelope and objects intact. The Storage API stamps owner_id.
do $$ begin
 if exists(select 1 from storage.objects where bucket_id='sf-private-room'
  and owner_id is distinct from '8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1') then
  raise exception 'Check original room ownership before enabling CLUB 19';
 end if;
end $$;
drop policy room_owner_add on storage.objects;
drop policy room_owner_parts on storage.objects;
drop policy room_owner_delete on storage.objects;
drop policy room_owner_read on storage.objects;
create policy club19_select on storage.objects for select to authenticated using
 (bucket_id='sf-private-room' and owner_id=(select auth.uid()::text) and (select private.sf_active()));
create policy club19_remove on storage.objects for delete to authenticated using
 (bucket_id='sf-private-room' and owner_id=(select auth.uid()::text) and (select private.sf_active()));
create policy club19_add on storage.objects for insert to authenticated with check
 (bucket_id='sf-private-room' and owner_id=(select auth.uid()::text) and (select private.sf_active())
 and name ~ '^((posters/)?[a-f0-9-]{36}|parts/[a-f0-9-]{36}/[0-9]{1,3})$');
-- No overwriting the encryption envelope. Concurrent first visits re-read the winner.
create table public.club19_keys (
 member uuid primary key references auth.users(id) on delete cascade,
 envelope text not null check (length(envelope)=104)
);
alter table public.club19_keys enable row level security;
revoke all on public.club19_keys from public,anon,authenticated;
grant select,insert(member,envelope) on public.club19_keys to authenticated;
create policy club19_personal on public.club19_keys for all to authenticated
 using(member=(select auth.uid()) and (select private.sf_active()))
 with check(member=(select auth.uid()) and (select private.sf_active()));

-- Separate wrapping secrets are held in Vault. No client receives another account's secret.
create table private.club19_secrets (
 member uuid primary key references auth.users(id) on delete cascade,
 secret_id uuid not null unique
);
revoke all on private.club19_secrets from public, anon, authenticated;
alter table private.club19_secrets enable row level security;
create function private.club19_wrap(expected uuid) returns text
 language plpgsql security definer set search_path='' as $$
declare caller uuid:=auth.uid(); sid uuid; value text;
begin
 if caller is null or expected is distinct from caller or not private.sf_active() then
   raise exception 'Access denied' using errcode='42501';
 end if;
 perform pg_advisory_xact_lock(hashtextextended(caller::text,19));
 select secret_id into sid from private.club19_secrets where member=caller;
 if not found then
   if exists(select from public.club19_keys where member=caller) then raise exception 'Missing secret'; end if;
   sid:=vault.create_secret(encode(extensions.gen_random_bytes(32),'base64'));
   insert into private.club19_secrets(member,secret_id) values(caller,sid);
 end if;
 select decrypted_secret into strict value from vault.decrypted_secrets where id=sid;
 return value;
end $$;
create function public.club19_wrap(expected uuid) returns text
 language sql security invoker set search_path='' as $$select private.club19_wrap(expected)$$;
revoke all on function private.club19_wrap(uuid),public.club19_wrap(uuid) from public,anon;
grant execute on function private.club19_wrap(uuid),public.club19_wrap(uuid) to authenticated;

-- Retire the previous member-facing API. Keep all historic rows for rollback.
revoke execute on function public.circle_library(uuid),public.member_faces(uuid[]),
 public.savefile_shared_collection(uuid),public.savefile_shared_posts(uuid),public.savefile_shared_updates(uuid),
 public.sf_feed_scores(),public.sf_overview() from public, anon, authenticated;
revoke all on public.savefile_updates,public.sf_captures,public.savefile_games,
 public.sf_flags,public.sf_links,public.sf_events,public.sf_log,public.screenfile_titles,
 public.sf_people,public.sf_entries,public.sf_login_art,public.sf_devices,public.sf_pairs,
 public.sf_chat,public.sf_site_logos,public.sf_nights,public.sf_ballots,public.sf_catalog,
 public.sf_rules,public.sf_ideas,public.sf_shows,public.sf_banners,public.sf_marvel,
 public.sf_titles,public.sf_title_reviews from public,anon,authenticated;
revoke insert(envelope) on public.sf_room_key from authenticated;
select cron.alter_job(jobid,active:=false) from cron.job where jobname in ('sf-club-push','sf-steam-india');
