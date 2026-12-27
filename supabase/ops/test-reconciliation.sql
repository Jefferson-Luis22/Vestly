-- Somente para a pilha local descartável. A transação não persiste dados.
begin;
do $test$
declare
  person uuid:=gen_random_uuid();
  purchase uuid:=gen_random_uuid();
  snapshot jsonb;
begin
  insert into auth.users(id) values(person);
  insert into vestly_private.orders(id,buyer,bp,created)
    values(purchase,person,0,now()-interval '1 day');
  snapshot:=public.next_payment_check(person);
  if (snapshot->>'id')::uuid is distinct from purchase or public.next_payment_check(person) is not null
    then raise exception 'Reserva incorreta'; end if;
  update vestly_private.payment_checks set started=now()-interval '6 minutes' where order_id=purchase;
  if public.finish_payment_check(snapshot,'matched') or not exists(
    select from vestly_private.payment_review where order_id=purchase and reason='interrupted')
    then raise exception 'Conferência expirada'; end if;
  update vestly_private.payment_checks set started=now()-interval '2 hours' where order_id=purchase;
  snapshot:=public.next_payment_check(person);
  update vestly_private.orders set updated=now() where id=purchase;
  if public.finish_payment_check(snapshot,'matched') then raise exception 'Estado obsoleto'; end if;
end;$test$;
rollback;
