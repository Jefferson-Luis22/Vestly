begin read only;
select current_database(),current_user,inet_server_addr(),to_regclass('supabase_migrations.schema_migrations') as history;
select schemaname,tablename,policyname,roles,cmd,qual,with_check from pg_policies where (schemaname,tablename) in (('public','vestly'),('storage','objects'));
select extname from pg_extension where extname in ('pg_net','pg_cron','supabase_vault');
do $guard$
declare
 present boolean:=to_regclass('public.vestly') is not null;
 removal boolean:=to_regprocedure('public.remove_vestly_account()') is not null;
 bucket boolean:=exists(select from storage.buckets where id='vestly-backups');
 policy_found boolean:=exists(select from pg_policies where schemaname='storage' and tablename='objects' and policyname='vestly_own_backup');
begin
 if not (present or removal or bucket or policy_found) then
  raise notice 'Vazio';
  -- INSTALL
 elsif not (present and removal and bucket and policy_found) then raise exception 'Instalação parcial. Revise os objetos ausentes antes de aplicar.';
 else
 if not exists(select from pg_class where oid='public.vestly'::regclass and relrowsecurity)
 or (select string_agg(column_name||':'||data_type||':'||is_nullable,',' order by ordinal_position) from information_schema.columns where table_schema='public' and table_name='vestly')<>'owner:uuid:NO,version:integer:NO,payload:jsonb:NO'
 or not exists(select from pg_constraint where conrelid='public.vestly'::regclass and contype='p' and pg_get_constraintdef(oid)='PRIMARY KEY (owner)')
 or not exists(select from pg_constraint where conrelid='public.vestly'::regclass and confrelid='auth.users'::regclass and confdeltype='c' and pg_get_constraintdef(oid) like 'FOREIGN KEY (owner)%')
 or has_table_privilege('anon','public.vestly','select,insert,update,delete')
 or has_table_privilege('authenticated','public.vestly','delete,truncate')
 or not (has_table_privilege('authenticated','public.vestly','select') and has_table_privilege('authenticated','public.vestly','update') and has_table_privilege('authenticated','public.vestly','insert'))
 or (select count(*) from pg_policies where schemaname='public' and tablename='vestly')<>1
 or not exists(select from pg_policies where schemaname='public' and tablename='vestly' and policyname='private_workspace' and cmd='ALL' and roles='{authenticated}' and qual=with_check and regexp_replace(lower(qual),'[()[:space:]]','','g')='selectauth.uidasuid=owner')
 or not exists(select from pg_proc where oid='public.remove_vestly_account()'::regprocedure and prosecdef and proconfig is not null and prosrc in ($body$
begin
if auth.uid() is null or coalesce((auth.jwt()->>'iat')::bigint,0)<extract(epoch from now())-300 then raise exception 'Entre novamente'; end if;
delete from auth.users where id=auth.uid();
end;$body$,$body$
begin
perform public.check_vestly_removal();
delete from auth.users where id=auth.uid();
end;$body$))
 or has_function_privilege('anon','public.remove_vestly_account()','execute')
 or not has_function_privilege('authenticated','public.remove_vestly_account()','execute')
 or not exists(select from storage.buckets where id='vestly-backups' and not public and file_size_limit=5242880 and allowed_mime_types=array['application/json'])
 or not exists(select from pg_policies where schemaname='storage' and tablename='objects' and policyname='vestly_own_backup' and roles='{authenticated}' and cmd='ALL' and qual=with_check and regexp_replace(lower(qual),'[()[:space:]]','','g')=$expr$bucket_id='vestly-backups'::textandname=selectauth.uidasuid::text||'/copia.json'::text$expr$)
 then raise exception 'Divergência. Compare esquema, políticas, permissões, função e bucket com a base oficial.';end if;
 raise notice 'Base completa e compatível';
 end if;
end;$guard$;
commit;
