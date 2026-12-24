create policy room_owner_parts on storage.objects for insert to authenticated
with check (bucket_id='sf-private-room' and (select auth.uid())='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1'
and (select private.sf_active()) and name ~ '^parts/[0-9a-f-]{36}/[0-9]{1,3}$');
