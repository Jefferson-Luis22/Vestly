create table vestly_private.rooms(id uuid primary key default gen_random_uuid(),host uuid references auth.users on delete cascade not null,title text not null check(length(trim(title)) between 1 and 80),invite uuid unique default gen_random_uuid());
create table vestly_private.members(room uuid references vestly_private.rooms on delete cascade,person uuid references auth.users on delete cascade,nick text not null check(length(trim(nick)) between 1 and 40),alias uuid unique default gen_random_uuid(),visible boolean default false,subject boolean default false,since timestamptz,seen timestamptz default now(),primary key(room,person));
create function public.rooms(op text,args jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();r vestly_private.rooms; rid uuid:=(args->>'room')::uuid; boundary timestamptz; data jsonb;
begin
 if u is null then raise exception 'login'; end if;
 if op='create' then
 insert into vestly_private.rooms(host,title) values(u,args->>'title') returning * into r;
 elsif op in ('preview','join') then
 if not public.take_quota(u,'invite',60) then return null;end if;
 select * into r from vestly_private.rooms where invite=(args->>'code')::uuid for share;
 if not found then return null;end if;
 if op='preview' then return to_jsonb(r.title);end if;
 elsif op='list' then
 update vestly_private.members set seen=now() where person=u;
 return coalesce((select jsonb_agg(jsonb_build_object('room',id,'title',title,'code',case when host=u then invite end,'visible',visible,'subject',subject,'ranking',since is not null)) from vestly_private.rooms join vestly_private.members on room=id where person=u),'[]');
 else
 select * into r from vestly_private.rooms where id=rid for update;
 if not exists(select from vestly_private.members where room=rid and person=u) then raise exception 'Acesso encerrado';end if;
 end if;
 if op in ('create','join') then
 insert into vestly_private.members(room,person,nick) values(r.id,u,args->>'nick') on conflict do nothing;
 return to_jsonb(r.id);
 elsif op='privacy' then
 update vestly_private.members set visible=(args->>'visible')::boolean,subject=(args->>'subject')::boolean,since=case when (args->>'ranking')::boolean then coalesce(since,clock_timestamp()) end where room=rid and person=u;
 elsif op='leave' and u<>r.host then delete from vestly_private.members where room=rid and person=u;
 elsif op='view' then
 boundary:=date_trunc(case args->>'period' when 'month' then 'month' when 'week' then 'week' else 'day' end,now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
 select jsonb_agg(jsonb_build_object('alias',m.alias,'name',nick,'me',person=u,
 'status',case when visible and seen>now()-interval '70 seconds' then case when s.id is null then 'Offline' when s.running is null or s.running+s.max_segment<now() or (s.minutes>0 and s.active+(now()-s.running)>=make_interval(mins=>s.minutes)) then 'Pausado' else 'Estudando agora' end end,
 'provisional',case when visible and seen>now()-interval '70 seconds' and s.id is not null then
  greatest(0,extract(epoch from least(make_interval(mins=>nullif(s.minutes,0)),s.active+case when s.running is null then interval '0' else least(s.max_segment,now()-s.running) end)))::int end,
 'sub',case when visible and subject and seen>now()-interval '70 seconds' then s.sub end,
 'seconds',case when since is not null then (select coalesce(sum(extract(epoch from (b-greatest(a,boundary,since)))),0)::int from vestly_private.spans join vestly_private.sessions z on session_id=z.id where z.owner=m.person and z.ended is not null and not z.discarded and b>greatest(boundary,since)) end)) into data
 from vestly_private.members m left join vestly_private.sessions s on s.owner=m.person and s.ended is null where m.room=rid;
 return data;
 elsif u=r.host then
 if op='rotate' then update vestly_private.rooms set invite=gen_random_uuid() where id=rid;
 elsif op='rename' then update vestly_private.rooms set title=args->>'title' where id=rid;
 elsif op='delete' then delete from vestly_private.rooms where id=rid;
 elsif op='remove' then delete from vestly_private.members where room=rid and alias=(args->>'alias')::uuid and person<>u;
 elsif op='transfer' then update vestly_private.rooms set host=(select person from vestly_private.members where room=rid and alias=(args->>'alias')::uuid) where id=rid;
 end if;
 else raise exception 'Acesso negado';end if;
 return 'true';
end;$$;
revoke all on function public.rooms from public,anon;
grant execute on function public.rooms to authenticated;
