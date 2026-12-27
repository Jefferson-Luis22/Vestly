-- Os clientes não acessam as tabelas internas diretamente. As RPCs do
-- proprietário continuam responsáveis por conferir o usuário e a operação.
alter table vestly_private.sessions enable row level security;
alter table vestly_private.spans enable row level security;
alter table vestly_private.usage enable row level security;
alter table vestly_private.devices enable row level security;
alter table vestly_private.deliveries enable row level security;

-- Uma política permissiva de outro aplicativo não deve abrir o bucket do Vestly.
-- O Storage do Supabase já habilita RLS em storage.objects.
create policy vestly_backup_boundary on storage.objects as restrictive
  for all to authenticated
  using (bucket_id <> 'vestly-backups' or name = (select auth.uid())::text || '/copia.json')
  with check (bucket_id <> 'vestly-backups' or name = (select auth.uid())::text || '/copia.json');
create policy vestly_backup_anonymous on storage.objects as restrictive
  for all to anon
  using (bucket_id <> 'vestly-backups')
  with check (bucket_id <> 'vestly-backups');

-- O aplicativo sincroniza por versão. Só avance uma unidade, inclusive ao
-- finalizar um cronômetro. A migração não reescreve documentos existentes.
create function vestly_private.check_workspace() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if (tg_op = 'INSERT' and new.version <> 1)
    or (tg_op = 'UPDATE' and (new.owner <> old.owner or new.version <> old.version + 1)) then
    raise exception 'Versão incompatível. Atualize seus estudos antes de salvar.'
      using errcode = '23514';
  end if;
  if jsonb_typeof(new.payload) <> 'object'
    or jsonb_typeof(new.payload->'rows') is distinct from 'array' then
    raise exception 'Documento de estudos inválido' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function vestly_private.check_workspace() from public, anon, authenticated;
create trigger vestly_check_workspace before insert or update on public.vestly
  for each row execute function vestly_private.check_workspace();

-- A fila envia a no máximo 20 dispositivos por titular. Evite aceitar
-- silenciosamente inscrições que o worker não processará.
create or replace function public.device(subscription_data jsonb, enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  ep text := subscription_data->>'endpoint';
  u uuid := auth.uid();
begin
  if u is null or enabled is null or ep is null or octet_length(subscription_data::text) > 4096
    or ep !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)?push\.apple\.com)/[^[:space:]]+$' then
    raise exception 'Dispositivo inválido';
  end if;
  if not enabled then
    delete from vestly_private.devices where owner = u and endpoint = ep;
    return;
  end if;
  if coalesce(subscription_data #>> '{keys,auth}', '') !~ '^[A-Za-z0-9_-]{22}(==)?$'
    or coalesce(subscription_data #>> '{keys,p256dh}', '') !~ '^[A-Za-z0-9_-]{87}=?$' then
    raise exception 'Dispositivo inválido';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text, 2));
  if (select count(*) from vestly_private.devices where owner = u and endpoint <> ep) >= 20 then
    raise exception 'Limite de dispositivos atingido';
  end if;
  insert into vestly_private.devices(owner, subscription, endpoint) values (u, subscription_data, ep)
    on conflict (endpoint) do update set subscription = excluded.subscription
    where vestly_private.devices.owner = u;
  if not found then raise exception 'Não foi possível registrar o dispositivo'; end if;
end;
$$;
revoke all on function public.device(jsonb,boolean) from public, anon;
grant execute on function public.device(jsonb,boolean) to authenticated;

create or replace function public.dispatch(u uuid, tag_key text, device_id uuid default null,
                                         outcome int default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare batch jsonb;
begin
  if device_id is null then
    with claimed as (
      insert into vestly_private.deliveries(device,tag)
        select id,tag_key from vestly_private.devices where owner = u limit 20
      on conflict(device,tag) do update
        set retry = now() + interval '1 minute', attempts = vestly_private.deliveries.attempts + 1
        where vestly_private.deliveries.attempts < 3 and vestly_private.deliveries.retry <= now()
      returning device
    )
    select jsonb_agg(jsonb_build_object('id',id,'sub',subscription))
      into batch from claimed join vestly_private.devices on id = device;
    return batch;
  end if;
  if outcome in (410,404) then
    delete from vestly_private.devices where id = device_id and owner = u;
  elsif outcome = 200 then
    update vestly_private.deliveries d set retry = null
      from vestly_private.devices v
      where v.owner = u and v.id = device_id and d.device = v.id and d.tag = tag_key;
  end if;
  return null;
end;
$$;
revoke all on function public.dispatch(uuid,text,uuid,int) from public, anon, authenticated;
grant execute on function public.dispatch(uuid,text,uuid,int) to service_role;
