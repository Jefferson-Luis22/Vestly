create or replace function public.remove_vestly_account() returns void language plpgsql security definer set search_path='' as $fn$
begin
if auth.uid() is null or coalesce((auth.jwt()->>'iat')::bigint,0)<extract(epoch from now())-300 then raise exception 'Entre novamente'; end if;
delete from auth.users where id=auth.uid();
end;$fn$;
drop function public.check_vestly_removal();
alter table vestly_private.orders drop constraint orders_buyer_fkey,
 add constraint orders_buyer_fkey foreign key (buyer) references auth.users(id) on delete cascade;
