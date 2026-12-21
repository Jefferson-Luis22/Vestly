create table vestly_private.devices(id uuid primary key default gen_random_uuid(),owner uuid not null references auth.users on delete cascade,subscription jsonb not null,endpoint text unique not null);
create table vestly_private.deliveries(device uuid references vestly_private.devices on delete cascade,tag text,attempts int default 1,retry timestamptz default now()+interval '1 minute',primary key(device,tag));
create function public.device(subscription_data jsonb,enabled boolean) returns void language plpgsql security definer set search_path='' as $$
declare ep text:=subscription_data->>'endpoint'; u uuid:=auth.uid();
begin
 if u is null or ep !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)?push\.apple\.com)/' or length(subscription_data::text)>4096 then raise exception 'Dispositivo inválido'; end if;
 if enabled then
 insert into vestly_private.devices(owner,subscription,endpoint) values(u,subscription_data,ep) on conflict(endpoint) do update set subscription=excluded.subscription where vestly_private.devices.owner=u;
 else delete from vestly_private.devices where owner=u and endpoint=ep;end if;
end;$$;
revoke all on function public.device from public,anon;
grant execute on function public.device to authenticated;
create function public.dispatch(u uuid,tag_key text,device_id uuid default null,outcome int default null) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if device_id is null then
 return (with claimed as (
 insert into vestly_private.deliveries(device,tag) select id,tag_key from vestly_private.devices where owner=u limit 20
 on conflict(device,tag) do update set retry=now()+interval '1 minute',attempts=vestly_private.deliveries.attempts+1 where vestly_private.deliveries.attempts<3 and vestly_private.deliveries.retry<=now() returning device)
 select jsonb_agg(jsonb_build_object('id',id,'sub',subscription)) from claimed join vestly_private.devices on id=device);
 end if;
 if outcome in (410,404) then delete from vestly_private.devices where id=device_id and owner=u;
 elsif outcome=200 then update vestly_private.deliveries set retry=null where device=device_id and tag=tag_key;end if;
 return null;
end;$$;
revoke all on function public.dispatch from public,anon,authenticated;
grant execute on function public.dispatch to service_role;
