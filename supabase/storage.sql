begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('vestly-backups','vestly-backups',false,5242880,array['application/json']);
create policy vestly_own_backup on storage.objects for all to authenticated
using (bucket_id='vestly-backups' and name=(select auth.uid())::text || '/copia.json')
with check (bucket_id='vestly-backups' and name=(select auth.uid())::text || '/copia.json');
commit;
