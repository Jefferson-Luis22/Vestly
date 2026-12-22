-- Old links were reusable. Replace them without changing any memberships.
alter table vestly_private.rooms
  add column invite_until timestamptz not null default (now() + interval '24 hours');
update vestly_private.rooms set invite = gen_random_uuid();
alter table vestly_private.rooms enable row level security;
alter table vestly_private.members enable row level security;
create index members_person on vestly_private.members(person);
create index finished_study on vestly_private.sessions(owner, ended)
  where ended is not null and not discarded;

-- Preserve the previous implementation for rollback, outside the PostgREST schema.
alter function public.rooms(text,jsonb) set schema vestly_private;
revoke all on function vestly_private.rooms(text,jsonb) from public, anon, authenticated, service_role;

create function public.rooms(op text, args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  u uuid := auth.uid();
  rid uuid := (args->>'room')::uuid;
  r vestly_private.rooms;
  boundary timestamptz;
  data jsonb;
  t timestamptz := statement_timestamp();
begin
  if u is null then raise exception 'Sessão necessária'; end if;

  if op = 'create' then
    if not public.take_quota(u, 'room-create', 20) then return null; end if;
    insert into vestly_private.rooms(host,title) values(u,trim(args->>'title')) returning * into r;
  elsif op in ('preview','join') then
    if not public.take_quota(u,'invite',60) then return null; end if;
    -- Two guests cannot consume the same invitation, even in concurrent calls.
    select * into r from vestly_private.rooms where invite=(args->>'code')::uuid for update;
    if not found or r.invite_until <= clock_timestamp() then return null; end if;
    if op = 'preview' then return to_jsonb(r.title); end if;
  elsif op = 'list' then
    update vestly_private.members set seen=t where person=u and visible;
    return coalesce((select jsonb_agg(jsonb_build_object(
      'room',id,'title',title,'host',host=u,
      'code',case when host=u and invite_until>t then invite end,
      'expires',case when host=u and invite_until>t then invite_until end,
      'visible',visible,'subject',visible and subject,'ranking',since is not null
    ) order by title,id) from vestly_private.rooms
    join vestly_private.members on room=id where person=u),'[]');
  else
    if not exists(select from vestly_private.members where room=rid and person=u) then
      raise exception 'Acesso encerrado';
    end if;
    if op='view' then
      select * into r from vestly_private.rooms where id=rid for share;
    else
      select * into r from vestly_private.rooms where id=rid for update;
    end if;
    if not exists(select from vestly_private.members where room=rid and person=u) then
      raise exception 'Acesso encerrado';
    end if;
  end if;

  if op in ('create','join') then
    insert into vestly_private.members(room,person,nick) values(r.id,u,trim(args->>'nick'))
      on conflict(room,person) do nothing;
    if found and op='join' then
      update vestly_private.rooms set invite=gen_random_uuid(),
        invite_until=clock_timestamp()+interval '24 hours' where id=r.id;
    end if;
    return to_jsonb(r.id);
  elsif op='privacy' then
    update vestly_private.members set
      visible=coalesce((args->>'visible')::boolean,false),
      subject=coalesce((args->>'visible')::boolean and (args->>'subject')::boolean,false),
      since=case when (args->>'ranking')::boolean then coalesce(since,clock_timestamp()) end
      where room=rid and person=u;
  elsif op='leave' and u<>r.host then
    delete from vestly_private.members where room=rid and person=u;
  elsif op='view' then
    boundary:=date_trunc(case args->>'period' when 'month' then 'month' when 'week' then 'week' else 'day' end,
      t at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
    select jsonb_agg(jsonb_build_object(
      'alias',m.alias,'name',nick,'me',person=u,'host',person=r.host,
      'status',case when m.visible then case
        when not online then 'Offline'
        when s.id is null then 'Disponível'
        when running is null or remaining<=interval '0' then 'Pausado'
        else 'Estudando agora' end end,
      'provisional',case when online and s.id is not null then
        floor(extract(epoch from least(cap,s.active+elapsed))) end,
      'remaining',case when online and running is not null then
        greatest(0,floor(extract(epoch from remaining))) end,
      'sub',case when online and m.subject then s.sub end,
      'seconds',case when since is not null then (
        select coalesce(sum(extract(epoch from (b-greatest(a,boundary,since)))),0)::int
        from vestly_private.spans join vestly_private.sessions z on session_id=z.id
        where z.owner=m.person and z.ended is not null and not z.discarded
          and z.ended>greatest(boundary,since) and b>greatest(boundary,since)
      ) end
    ) order by person=r.host desc,m.nick,m.alias) into data
    from vestly_private.members m
    left join vestly_private.sessions s on s.owner=m.person and s.ended is null
    cross join lateral (select
      m.visible and m.seen>t-interval '70 seconds' as online,
      make_interval(mins=>nullif(s.minutes,0)) as cap,
      case when s.running is null then interval '0' else greatest(interval '0',t-s.running) end as age
    ) live
    cross join lateral (select
      least(s.max_segment,age) as elapsed,
      least(s.max_segment,cap-s.active)-age as remaining
    ) clock
    where m.room=rid;
    return data;
  elsif u=r.host and op in ('remove','transfer','rotate') then
    if op='remove' then
      delete from vestly_private.members where room=rid and alias=(args->>'alias')::uuid and person<>u;
      if not found then raise exception 'Participante inválido'; end if;
    elsif op='transfer' then
      select person into r.host from vestly_private.members
        where room=rid and alias=(args->>'alias')::uuid and person<>u;
      if not found then raise exception 'Participante inválido'; end if;
    end if;
    -- Former hosts and removed members must not retain an active invitation.
    update vestly_private.rooms set host=r.host, invite=gen_random_uuid(),
      invite_until=clock_timestamp()+interval '24 hours' where id=rid;
  elsif u=r.host and op='rename' then
    update vestly_private.rooms set title=trim(args->>'title') where id=rid;
  elsif u=r.host and op='delete' then
    delete from vestly_private.rooms where id=rid;
  else
    raise exception 'Acesso negado';
  end if;
  return 'true';
end;
$$;
revoke all on function public.rooms(text,jsonb) from public,anon;
grant execute on function public.rooms(text,jsonb) to authenticated;
