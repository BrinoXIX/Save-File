-- One immutable encrypted key envelope. The password never reaches Postgres.
create table public.sf_room_key (
 member uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 envelope text not null check(length(envelope) between 80 and 256)
);
alter table public.sf_room_key enable row level security;
revoke all on public.sf_room_key from public,anon,authenticated;
grant select,insert(envelope) on public.sf_room_key to authenticated;
create policy room_key_owner on public.sf_room_key for all to authenticated
 using (member=(select auth.uid()) and member='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1' and (select private.sf_active()))
 with check (member=(select auth.uid()) and member='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1' and (select private.sf_active()));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('sf-private-room','sf-private-room',false,50000000,array['application/octet-stream']);

create policy room_owner_read on storage.objects for select to authenticated
 using (bucket_id='sf-private-room' and (select auth.uid())='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1' and (select private.sf_active()));
create policy room_owner_add on storage.objects for insert to authenticated
 with check (bucket_id='sf-private-room' and (select auth.uid())='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1' and (select private.sf_active()) and name ~ '^[0-9a-f-]{36}$');
create policy room_owner_delete on storage.objects for delete to authenticated
 using (bucket_id='sf-private-room' and (select auth.uid())='8f7e8e4e-ff2d-4f9b-a0d4-67890fc2eec1' and (select private.sf_active()));
