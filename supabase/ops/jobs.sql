-- psql -v action=install|list|pause|resume|remove|validate
begin;
select set_config('vestly.operation', :'action', true);
do $$
declare op text:=current_setting('vestly.operation'); j bigint;
begin
 if op='install' then
 create extension if not exists pg_cron;
 create extension if not exists pg_net;
 if (select count(*) from vault.decrypted_secrets where name in ('vestly_url','vestly_job') and length(decrypted_secret)>15)<>2 then raise exception 'Configure Vault';end if;
 perform cron.schedule('vestly-worker','* * * * *',$cmd$
 select net.http_post(url:=(select decrypted_secret from vault.decrypted_secrets where name='vestly_url')||'/functions/v1/worker',
 headers:=jsonb_build_object('Content-Type','application/json','x-job',(select decrypted_secret from vault.decrypted_secrets where name='vestly_job')),body:='{}'::jsonb,timeout_milliseconds:=25000);
 $cmd$);
 end if;
 select jobid into j from cron.job where jobname='vestly-worker' and username=current_user;
 if op='remove' and j is not null then perform cron.unschedule(j);
 elsif op in ('pause','resume') and j is not null then perform cron.alter_job(j,active:=op='resume');
 elsif op='validate' and not exists(select from cron.job where jobid=j and active and schedule='* * * * *') then raise exception 'Worker inativo';end if;
end;$$;
select jobid,jobname,schedule,active from cron.job where jobname='vestly-worker';
select status,start_time,end_time from cron.job_run_details join cron.job using(jobid) where jobname='vestly-worker' order by start_time desc limit 5;
commit;
