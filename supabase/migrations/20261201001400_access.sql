-- A instalação preserva o modo atual. Apenas o operador pode ativar a cobrança.
create table if not exists vestly_private.access_mode (
  singleton boolean primary key check(singleton),
  enforced boolean not null
);
alter table vestly_private.access_mode enable row level security;
revoke all on vestly_private.access_mode from public,anon,authenticated,service_role;
insert into vestly_private.access_mode values(true,false) on conflict do nothing;

create function public.can_use_study_tools() returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (
   exists(select from vestly_private.access_mode where singleton and not enforced)
   or public.has_lifetime_access()
 )
$$;

create function vestly_private.guard_studies() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if not public.can_use_study_tools() then
   raise exception 'Acesso vitalício necessário' using errcode='PT403';
 end if;
 return new;
end;$$;
revoke all on function vestly_private.guard_studies() from public,anon,authenticated,service_role;
create trigger access_studies before insert or update on public.vestly
 for each row execute function vestly_private.guard_studies();

alter function public.study(text,jsonb) set schema vestly_private;
alter function public.rooms(text,jsonb) rename to rooms_with_invites;
alter function public.rooms_with_invites(text,jsonb) set schema vestly_private;
revoke all on function vestly_private.study(text,jsonb),vestly_private.rooms_with_invites(text,jsonb)
 from public,anon,authenticated,service_role;

create function public.study(action text,args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if coalesce(action,'') not in ('get','discard','pause') and not public.can_use_study_tools() then
   raise exception 'Acesso vitalício necessário' using errcode='PT403';
 end if;
 return vestly_private.study(action,args);
end;$$;
create function public.rooms(op text,args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if coalesce(op,'') not in ('list','leave','privacy','transfer','delete') and not public.can_use_study_tools() then
   raise exception 'Acesso vitalício necessário' using errcode='PT403';
 end if;
 return vestly_private.rooms_with_invites(op,args);
end;$$;
revoke all on function public.can_use_study_tools(),public.study(text,jsonb),public.rooms(text,jsonb)
 from public,anon;
grant execute on function public.can_use_study_tools(),public.study(text,jsonb),public.rooms(text,jsonb)
 to authenticated;
