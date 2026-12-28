-- Restore the app before CLUB 19. No account, media or catalog rows are rewritten.
-- Keep the encrypted secondary envelopes inaccessible for rollback.
do $$ begin
 if exists(select from storage.objects where bucket_id='sf-private-room' and
  (owner_id is distinct from '8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1' or name like 'posters/%')) then
  raise exception 'Review extra vault content first';
 end if;
 if exists(select from storage.objects where bucket_id='sf-private-room') and
 not exists(select from public.sf_room_key where member='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1') then
  raise exception 'Missing original envelope';
 end if;
end $$;
revoke execute on function public.club19_wrap(uuid),private.club19_wrap(uuid) from public,anon,authenticated;
revoke all on public.club19_keys from public,anon,authenticated;
revoke insert(member,envelope) on public.club19_keys from authenticated;
drop policy club19_select on storage.objects;
drop policy club19_remove on storage.objects;
drop policy club19_add on storage.objects;
create policy room_owner_read on storage.objects for select to authenticated using
 (bucket_id='sf-private-room' and (select auth.uid())='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1' and owner_id=(select auth.uid()::text) and (select private.sf_active()));
create policy room_owner_delete on storage.objects for delete to authenticated using
 (bucket_id='sf-private-room' and (select auth.uid())='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1' and owner_id=(select auth.uid()::text) and (select private.sf_active()));
create policy room_owner_add on storage.objects for insert to authenticated with check
 (bucket_id='sf-private-room' and (select auth.uid())='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1' and owner_id=(select auth.uid()::text) and (select private.sf_active()) and name ~ '^([0-9a-f-]{36}|parts/[0-9a-f-]{36}/[0-9]{1,3})$');
grant insert(envelope) on public.sf_room_key to authenticated;
-- Keep the invite gate and the original column restrictions on the Social API.
grant select,insert,update,delete on public.savefile_games,public.screenfile_titles,public.savefile_updates,
 public.sf_rules,public.sf_catalog,public.sf_people,public.sf_entries,public.sf_login_art,
 public.sf_site_logos,public.sf_banners,public.sf_titles to authenticated;
grant select on public.sf_login_art,public.sf_site_logos to anon;
grant select,insert,delete on public.sf_captures to authenticated;
grant select,insert(target),delete on public.sf_links to authenticated;
grant select,insert(subject,reason),update(resolved) on public.sf_flags to authenticated;
grant select,insert(game),delete on public.sf_events to authenticated;
grant select,insert(action) on public.sf_log to authenticated;
grant select,insert(kind,body),update(status) on public.sf_ideas to authenticated;
grant select,delete,insert(endpoint,keys,hours),update(endpoint,keys,hours) on public.sf_devices to authenticated;
grant select,insert(recipient),update(accepted),delete on public.sf_pairs to authenticated;
grant select,insert(pair,body),delete on public.sf_chat to authenticated;
grant select,insert(member),delete on public.sf_shows to authenticated;
grant select,delete,insert(kind,title,info,image,favorite),update(kind,title,info,image,favorite) on public.sf_marvel to authenticated;
grant select,insert(pair,title,kind),delete on public.sf_nights to authenticated;
grant select,insert(nomination,vote),update(vote),delete on public.sf_ballots to authenticated;
grant select,delete,insert(source,rating,edition,body),update(rating,edition,body) on public.sf_title_reviews to authenticated;
grant execute on function public.member_faces(uuid[]),public.circle_library(uuid),public.sf_overview(),public.sf_feed_scores() to authenticated;
-- The price tracker and public sharing had already been disabled before CLUB 19.
select cron.alter_job(jobid,active:=true) from cron.job where jobname='sf-club-push';
notify pgrst,'reload schema';
