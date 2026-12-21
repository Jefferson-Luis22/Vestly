create schema if not exists vestly_private;
revoke all on schema vestly_private from public,anon,authenticated;
create table vestly_private.sessions(
 id uuid primary key, owner uuid not null references auth.users on delete cascade,
 sub text not null,topic text,block text, minutes integer check(minutes between 0 and 1440),
 started timestamptz default now(), running timestamptz, ended timestamptz, discarded boolean default false,
 zone text not null, active interval default interval '0', max_segment interval default interval '2 hours'
);
create unique index one_running on vestly_private.sessions(owner) where ended is null;
create table vestly_private.spans(
 session_id uuid references vestly_private.sessions on delete cascade,
 a timestamptz not null,b timestamptz not null,primary key(session_id,a),check(b>=a)
);
create function public.study(action text, args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); s vestly_private.sessions; t timestamptz; stop_at timestamptz; doc jsonb; rec jsonb; parts jsonb;
begin
 if u is null then raise exception 'Sessão necessária'; end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,0));
 t:=clock_timestamp();
 select * into s from vestly_private.sessions where owner=u and ended is null for update;
 if action='start' and s.id is null then
  if nullif(trim(args->>'sub'),'') is null or not exists(select from pg_timezone_names where name=args->>'zone') then raise exception 'Dados inválidos'; end if;
  insert into vestly_private.sessions(id,owner,sub,topic,block,minutes,zone,running)
  values((args->>'id')::uuid,u,left(args->>'sub',150),left(args->>'topic',500),args->>'block',(args->>'limit')::int,args->>'zone',t)
  on conflict do nothing returning * into s;
 elsif action not in ('get','start') then
  if s.id is distinct from (args->>'id')::uuid or s.id is null then
   if action in ('finish','discard') and exists(select from vestly_private.sessions where owner=u and id=(args->>'id')::uuid and ended is not null) then return jsonb_build_object('closed',true);end if;
   raise exception 'Atualize a sessão';
  end if;
  if s.running is not null and action in ('pause','finish','discard','continue') then
   stop_at:=least(t,s.running+s.max_segment,s.running+make_interval(mins=>nullif(s.minutes,0))-s.active);
   if action='continue' and t<s.running+s.max_segment then raise exception 'Em curso'; end if;
   if stop_at>s.running then
    insert into vestly_private.spans values(s.id,s.running,stop_at);
    s.active:=s.active+(stop_at-s.running);
   end if;
   s.running:=null;
  end if;
  if action in ('resume','continue') and s.running is null then s.running:=t; end if;
  if action in ('finish','discard') then
   s.ended:=t; s.discarded:=action='discard';
   if not s.discarded then
    select payload into strict doc from public.vestly where owner=u for update;
    select jsonb_agg(jsonb_build_object('date',day::date,'min',duration)) into parts from (
     select day,sum(extract(epoch from (least(b,(day+interval '1 day') at time zone s.zone)-greatest(a,day at time zone s.zone)))/60) duration
     from vestly_private.spans cross join lateral generate_series(date_trunc('day',a at time zone s.zone),date_trunc('day',b at time zone s.zone),interval '1 day') day
     where session_id=s.id and day at time zone s.zone<b group by day) q;
    rec:=jsonb_build_object('t',2,'id',s.id,'block',s.block,'sub',s.sub,'topic',s.topic,'date',(t at time zone s.zone)::date,'min',extract(epoch from s.active)/60,'parts',parts,'origin','timer');
    update public.vestly set version=version+1,payload=jsonb_set(doc,'{rows}',jsonb_build_array(rec)||coalesce((select jsonb_agg(case when x->>'id'=s.block and x->>'t'='1' then x||'{"done":true}' else x end) from jsonb_array_elements(doc->'rows') x),'[]')) where owner=u;
   end if;
  end if;
  update vestly_private.sessions set running=s.running,active=s.active,ended=s.ended,discarded=s.discarded where id=s.id;
 end if;
 if s.id is null or s.ended is not null then return null;end if;
 return jsonb_build_object('id',s.id,'block',s.block,'sub',s.sub,'topic',s.topic,'ms',extract(epoch from s.active)*1000,'from',coalesce(extract(epoch from s.running)*1000,0),'limit',s.minutes,'server',extract(epoch from t)*1000);
end;$$;
revoke all on function public.study from public,anon;
grant execute on function public.study to authenticated;
