-- Apenas para homologação. A confirmação pertence à função de servidor.
alter function public.shop(text,jsonb) set schema vestly_private;
alter function public.payment(text,jsonb) set schema vestly_private;
revoke all on function vestly_private.shop(text,jsonb), vestly_private.payment(text,jsonb)
  from public, anon, authenticated, service_role;

-- A janela cobre a criação da preferência e o salvamento do URL.
alter table vestly_private.orders add column preparing_until timestamptz, add column lease uuid;
create unique index one_approved_per_buyer on vestly_private.orders (buyer) where status='approved';

-- Cada pagamento pertence a um único pedido. Uma preferência pode ter várias tentativas.
-- Preservar o vínculo no rollback para permitir conciliação e reaplicação.
create table if not exists vestly_private.payment_attempts (
  payment text primary key,
  order_id uuid not null references vestly_private.orders on delete cascade,
  stamp timestamptz not null,
  state text not null
);
alter table vestly_private.payment_attempts enable row level security;
revoke all on vestly_private.payment_attempts from public, anon, authenticated, service_role;
insert into vestly_private.payment_attempts(payment,order_id,stamp,state)
  select payment,id,updated,status from vestly_private.orders
  where payment is not null and updated is not null
  on conflict(payment) do update set stamp=excluded.stamp,state=excluded.state
  where payment_attempts.order_id=excluded.order_id and payment_attempts.stamp<excluded.stamp;

create function public.has_lifetime_access() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(
    select from vestly_private.orders o
    join vestly_private.payment_attempts a on a.order_id=o.id and a.payment=o.payment
    where o.buyer=auth.uid() and o.status='approved' and a.state='approved'
      and o.updated=a.stamp
  )
$$;
revoke all on function public.has_lifetime_access() from public,anon;
grant execute on function public.has_lifetime_access() to authenticated;

create function public.shop(op text,args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare o vestly_private.orders;
begin
  if auth.uid() is null or op is null then raise exception 'Login necessário'; end if;
  if op='status' then
    select * into o from vestly_private.orders where buyer=auth.uid()
      order by (status='approved') desc,created desc limit 1;
    return jsonb_build_object(
      'admin',exists(select from vestly_private.admins where person=auth.uid()),
      'status',o.status,'total',o.total,'code',o.code,
      'entitled',public.has_lifetime_access(),
      'waiting',o.status='pending' and o.payment is not null,
      'preparing',coalesce(o.preparing_until>now(),false),
      'url',case when o.status='pending' and o.payment is null then o.checkout end
    );
  end if;
  if op='report' then
    if not exists(select from vestly_private.admins where person=auth.uid())
      then raise exception 'Acesso negado'; end if;
    -- A venda direta não entra duas vezes por causa de um subtotal sem parceiro.
    return (select coalesce(jsonb_agg(t order by t.partner,t.code,t.status),'[]') from (
      select code,partner,status,count(*) sales,sum(total) cents
      from vestly_private.orders
      group by grouping sets ((code,partner,status),(partner,status))
      having grouping(code)=0 or partner is not null
    ) t);
  end if;
  if op='coupon' and (nullif(trim(args->>'partner'),'') is null
    or nullif(trim(args->>'name'),'') is null or (args->>'enabled') is null)
    then raise exception 'Confira o divulgador e o estado'; end if;
  return vestly_private.shop(op,args);
end;$$;
revoke all on function public.shop(text,jsonb) from public,anon;
grant execute on function public.shop(text,jsonb) to authenticated;

create function public.payment(op text,args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  u uuid:=(args->>'buyer')::uuid;
  o vestly_private.orders;
  reservation jsonb;
  pay text:=args->>'payment';
  stamp_at timestamptz:=(args->>'stamp')::timestamptz;
  state text:=args->>'status';
  attempt vestly_private.payment_attempts;
begin
  if u is null or op is null then raise exception 'Pedido inválido'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,1));
  if op in ('reserve','prepare') then
    if exists(select from vestly_private.orders where buyer=u and
      (status='in_mediation' or (status='pending' and payment is not null)))
      then raise exception 'Aguarde a análise do pagamento'; end if;
    reservation:=vestly_private.payment('reserve',args);
    if op='reserve' or reservation->>'checkout' is not null then return reservation; end if;
    update vestly_private.orders set preparing_until=now()+interval '90 seconds',lease=gen_random_uuid()
      where id=(reservation->>'id')::uuid and (preparing_until is null or preparing_until<=now())
      returning * into o;
    if not found then raise exception 'Checkout em preparação'; end if;
    return to_jsonb(o);
  end if;
  select * into strict o from vestly_private.orders where id=(args->>'id')::uuid and buyer=u for update;
  if op='link' then
    if o.lease is null or o.lease is distinct from (args->>'lease')::uuid
      or o.preparing_until<=now() or o.status<>'pending' or o.payment is not null
      or coalesce(args->>'url','') !~ '^https://sandbox[.]mercadopago[.]com[.]br/'
      then raise exception 'Preferência inválida'; end if;
    update vestly_private.orders set checkout=args->>'url',lease=null,preparing_until=null where id=o.id;
    return to_jsonb(args->>'url');
  end if;
  if op<>'event' or args->>'currency' is distinct from 'BRL'
    or (args->>'total')::int is distinct from o.total
    or coalesce(pay,'') !~ '^[0-9]{1,24}$' or stamp_at is null or not isfinite(stamp_at)
    or state is null or state not in ('approved','refunded','charged_back','in_mediation',
        'pending','in_process','authorized','rejected','cancelled','expired')
    then raise exception 'Evento inválido'; end if;

  perform pg_advisory_xact_lock(hashtextextended(pay,2));
  select * into attempt from vestly_private.payment_attempts where payment=pay;
  if found then
    if attempt.order_id<>o.id then raise exception 'Pagamento já vinculado'; end if;
    if attempt.stamp>=stamp_at then return 'false'; end if;
  end if;
  if o.status in ('refunded','charged_back') or
    (o.status in ('approved','in_mediation') and state not in ('approved','in_mediation','refunded','charged_back'))
    then return 'false'; end if;
  if o.payment is not null and o.payment<>pay then
    raise exception 'Pagamento divergente. Conciliar antes de continuar';
  end if;

  insert into vestly_private.events(payment,stamp,status) values(pay,stamp_at,state) on conflict do nothing;
  if not found then return 'false'; end if;
  insert into vestly_private.payment_attempts values(pay,o.id,stamp_at,state)
    on conflict(payment) do update set stamp=excluded.stamp,state=excluded.state;
  -- Recusa de uma tentativa não encerra a preferência nem libera o cupom.
  update vestly_private.orders set
    status=case when state in ('approved','refunded','charged_back','in_mediation') then state else 'pending' end,
    payment=case when state not in ('rejected','cancelled','expired') then pay end,
    updated=stamp_at,lease=null,preparing_until=null
    where id=o.id;
  return 'true';
end;$$;
revoke all on function public.payment(text,jsonb) from public,anon,authenticated;
grant execute on function public.payment(text,jsonb) to service_role;
