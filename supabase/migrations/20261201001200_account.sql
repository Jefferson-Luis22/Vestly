-- Não descartar pedidos ao excluir um usuário, inclusive pela API administrativa.
alter table vestly_private.orders drop constraint orders_buyer_fkey,
 add constraint orders_buyer_fkey foreign key (buyer) references auth.users(id) on delete restrict;

create function public.check_vestly_removal() returns uuid
language plpgsql security definer set search_path='' as $fn$
declare
 u uuid := auth.uid();
 claims jsonb := auth.jwt();
 t bigint := floor(extract(epoch from now()));
begin
 if u is null or coalesce((claims->>'iat')::bigint,0) not between t-300 and t+30
 or not exists (
   select from jsonb_array_elements(claims->'amr') m
   where m->>'method'='password' and (m->>'timestamp')::bigint between t-300 and t+30
 ) then raise exception 'Entre novamente'; end if;
 perform 1 from auth.users where id=u for update;
 if not found then raise exception 'Entre novamente'; end if;
 if exists(select from vestly_private.orders where buyer=u) then
   raise exception 'Pedido vinculado';
 end if;
 return u;
end;$fn$;
revoke all on function public.check_vestly_removal() from public,anon;
grant execute on function public.check_vestly_removal() to authenticated;

create or replace function public.remove_vestly_account() returns void
language plpgsql security definer set search_path='' as $fn$
begin
perform public.check_vestly_removal();
delete from auth.users where id=auth.uid();
end;$fn$;
