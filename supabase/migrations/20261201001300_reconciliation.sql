-- Homologação. A conferência não concede acesso nem altera o pedido.
create table if not exists vestly_private.payment_checks (
  order_id uuid primary key references vestly_private.orders(id) on delete restrict,
  started timestamptz not null,
  lease uuid,
  finished timestamptz,
  result text check (result in ('matched','missing','multiple','invalid','different','unavailable'))
);
alter table vestly_private.payment_checks enable row level security;
revoke all on vestly_private.payment_checks from public,anon,authenticated,service_role;

create function public.next_payment_check(test_user uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare item vestly_private.orders; ticket uuid:=gen_random_uuid();
begin
  perform pg_advisory_xact_lock(hashtextextended(test_user::text,13));
  if exists(select from vestly_private.payment_checks c join vestly_private.orders o on o.id=c.order_id
    where o.buyer=test_user and c.started>now()-interval '1 hour') then return null; end if;
  select o.* into item from vestly_private.orders o
    left join vestly_private.payment_checks c on c.order_id=o.id
    where o.buyer=test_user and o.created<=now()-interval '15 minutes'
    order by c.started nulls first,o.created,o.id limit 1;
  if not found then return null; end if;
  insert into vestly_private.payment_checks(order_id,started,lease) values(item.id,now(),ticket)
    on conflict(order_id) do update set started=now(),lease=ticket;
  return jsonb_build_object('id',item.id,'total',item.total,'status',item.status,
    'payment',item.payment,'updated',item.updated,'ticket',ticket);
end;$$;

create function public.finish_payment_check(snapshot jsonb,outcome text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
  if outcome is null then return false; end if;
  update vestly_private.payment_checks c set finished=now(),lease=null,result=outcome
    from vestly_private.orders o
    where c.order_id=o.id and o.id=(snapshot->>'id')::uuid
      and c.lease=(snapshot->>'ticket')::uuid and c.started>now()-interval '5 minutes'
      and o.updated is not distinct from (snapshot->>'updated')::timestamptz
      and o.payment is not distinct from snapshot->>'payment'
      and o.status=snapshot->>'status' and o.total=(snapshot->>'total')::int;
  return found;
end;$$;
revoke all on function public.next_payment_check(uuid),public.finish_payment_check(jsonb,text) from public,anon,authenticated;
grant execute on function public.next_payment_check(uuid),public.finish_payment_check(jsonb,text) to service_role;

create view vestly_private.payment_review as
 select order_id,started,finished,case when lease is not null and started<=now()-interval '5 minutes'
    then 'interrupted' else result end as reason
 from vestly_private.payment_checks
 where result<>'matched' or (lease is not null and started<=now()-interval '5 minutes');
revoke all on vestly_private.payment_review from public,anon,authenticated,service_role;
