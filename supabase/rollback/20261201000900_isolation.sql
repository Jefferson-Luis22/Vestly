-- Usar em uma transação após comparar ACLs e políticas com o estado anterior.
-- Restaura as definições de 20261201000700 e remove só as proteções de 00900.
drop trigger vestly_check_workspace on public.vestly;
drop function vestly_private.check_workspace();
drop policy vestly_backup_boundary on storage.objects;
drop policy vestly_backup_anonymous on storage.objects;

alter table vestly_private.sessions disable row level security;
alter table vestly_private.spans disable row level security;
alter table vestly_private.usage disable row level security;
alter table vestly_private.devices disable row level security;
alter table vestly_private.deliveries disable row level security;

create or replace function public.device(subscription_data jsonb,enabled boolean) returns void language plpgsql security definer set search_path='' as $$
declare ep text:=subscription_data->>'endpoint'; u uuid:=auth.uid();
begin
 if u is null or ep !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)?push\.apple\.com)/' or length(subscription_data::text)>4096 then raise exception 'Dispositivo inválido'; end if;
 if enabled then
 insert into vestly_private.devices(owner,subscription,endpoint) values(u,subscription_data,ep) on conflict(endpoint) do update set subscription=excluded.subscription where vestly_private.devices.owner=u;
 else delete from vestly_private.devices where owner=u and endpoint=ep;end if;
end;$$;
revoke all on function public.device from public,anon;
grant execute on function public.device to authenticated;
create or replace function public.dispatch(u uuid,tag_key text,device_id uuid default null,outcome int default null) returns jsonb language plpgsql security definer set search_path='' as $$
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
