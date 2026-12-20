begin;
create table public.vestly (
  owner uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  version int not null default 1, payload jsonb not null
);
alter table public.vestly enable row level security;
revoke all on public.vestly from public, anon, authenticated;
grant select, insert, update on public.vestly to authenticated;
create policy private_workspace on public.vestly for all to authenticated using ((select auth.uid())=owner) with check ((select auth.uid())=owner);
create function public.remove_vestly_account() returns void language plpgsql security definer set search_path='' as $$
begin
if auth.uid() is null or coalesce((auth.jwt()->>'iat')::bigint,0)<extract(epoch from now())-300 then raise exception 'Entre novamente'; end if;
delete from auth.users where id=auth.uid();
end;$$;
revoke execute on function public.remove_vestly_account() from public,anon;
grant execute on function public.remove_vestly_account() to authenticated;
commit;
