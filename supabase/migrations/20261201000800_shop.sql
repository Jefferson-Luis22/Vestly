create table vestly_private.admins(person uuid primary key references auth.users on delete cascade);
create table vestly_private.admin_log(person uuid,granted boolean,actor text,changed timestamptz default now());
create function vestly_private.set_admin(person_id uuid,enabled boolean) returns void language plpgsql set search_path='' as $$
begin
 if enabled then insert into vestly_private.admins values(person_id) on conflict do nothing;
 else delete from vestly_private.admins where person=person_id;end if;
 insert into vestly_private.admin_log(person,granted,actor) values(person_id,enabled,current_user);
end;$$;
revoke all on function vestly_private.set_admin from public,anon,authenticated;
create table vestly_private.coupons(code text primary key check(code ~ '^[A-Z0-9_-]{1,32}$'),partner text not null,partner_name text not null,bp int not null check(bp between 1 and 1500),enabled boolean default true,expires timestamptz,cap int check(cap>0));
create table vestly_private.orders(id uuid primary key default gen_random_uuid(),buyer uuid references auth.users on delete cascade,created timestamptz default now(),code text references vestly_private.coupons,partner text,partner_name text,bp int not null check(bp between 0 and 1500),discount int generated always as (15990*bp/10000) stored,total int generated always as (15990-15990*bp/10000) stored,status text default 'pending',payment text unique,checkout text,updated timestamptz);
create unique index pending_order on vestly_private.orders(buyer) where status='pending';
create table vestly_private.events(payment text,stamp timestamptz,status text,primary key(payment,stamp));
create function public.shop(op text,args jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();is_admin boolean; c vestly_private.coupons;o vestly_private.orders;k text:=nullif(upper(trim(args->>'code')),'');points int:=0;
begin
 if u is null then raise exception 'login';end if;
 select exists(select from vestly_private.admins where person=u) into is_admin;
 if is_admin and op='coupon' then
 insert into vestly_private.coupons values(k,args->>'partner',args->>'name',(args->>'bp')::int,(args->>'enabled')::boolean,nullif(args->>'expires','')::timestamptz,nullif(args->>'cap','')::int)
 on conflict(code) do update set partner=excluded.partner,partner_name=excluded.partner_name,bp=excluded.bp,enabled=excluded.enabled,expires=excluded.expires,cap=excluded.cap;
 return 'true';
 elsif is_admin and op='report' then
 return (select coalesce(jsonb_agg(t),'[]') from (select code,partner,partner_name,status,count(*) sales,sum(total) cents from vestly_private.orders group by grouping sets((code,partner,partner_name,status),(partner,status))) t);
 end if;
 select * into o from vestly_private.orders where buyer=u order by (status='approved') desc,created desc limit 1;
 if op='status' then return jsonb_build_object('admin',is_admin,'status',o.status,'total',o.total,'url',case when o.status='pending' then o.checkout end);end if;
 if op<>'quote' then raise exception 'Acesso negado';end if;
 if not public.take_quota(u,'quote',100) then return null;end if;
 if k is not null then
 select * into c from vestly_private.coupons where code=k and enabled and (expires is null or expires>now());
 if not found or c.cap<=(select count(*) from vestly_private.orders where code=k and status not in ('expired','cancelled')) then return null;end if;
 points:=c.bp;
 end if;
 return jsonb_build_object('code',k,'bp',points,'discount',15990*points/10000,'total',15990-15990*points/10000);
end;$$;
revoke all on function public.shop from public,anon;
grant execute on function public.shop to authenticated;
create function public.payment(op text,args jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=(args->>'buyer')::uuid; k text:=nullif(upper(trim(args->>'code')),'');c vestly_private.coupons;o vestly_private.orders;points int:=0;stamp_at timestamptz:=(args->>'stamp')::timestamptz;state text:=args->>'status';
begin
 perform pg_advisory_xact_lock(hashtextextended(u::text,1));
 if op='reserve' then
 if exists(select from vestly_private.orders where buyer=u and status='approved') then raise exception 'Acesso ativo';end if;
 select * into o from vestly_private.orders where buyer=u and status='pending';
 if not found then
 if k is not null then
 select * into c from vestly_private.coupons where code=k and enabled and (expires is null or expires>now()) for update;
 if not found or c.cap<=(select count(*) from vestly_private.orders where code=k and status not in ('expired','cancelled')) then raise exception 'Cupom indisponível';end if;
 points:=c.bp;
 end if;
 insert into vestly_private.orders(buyer,code,partner,partner_name,bp) values(u,k,c.partner,c.partner_name,points) returning * into o;
 end if;
 if o.total is distinct from (args->>'total')::int or o.code is distinct from k then raise exception 'Reconfirme o total';end if;
 return to_jsonb(o);
 end if;
 select * into strict o from vestly_private.orders where id=(args->>'id')::uuid and buyer=u for update;
 if op='link' then
 update vestly_private.orders set checkout=coalesce(checkout,args->>'url') where id=o.id and status='pending' returning * into strict o;
 return to_jsonb(o.checkout);
 end if;
 if op<>'event' or args->>'currency' is distinct from 'BRL' or (args->>'total')::int is distinct from o.total or state not in ('approved','refunded','charged_back','in_mediation','pending','rejected','cancelled','expired') then raise exception 'Evento inválido';end if;
 if o.updated>=stamp_at or (o.payment is not null and o.payment<>args->>'payment') then return 'false';end if;
 insert into vestly_private.events values(args->>'payment',stamp_at,state) on conflict do nothing;
 if not found then return 'false';end if;
 if state in ('approved','refunded','charged_back','in_mediation') then
 update vestly_private.orders set status=state,payment=args->>'payment',updated=stamp_at where id=o.id;
 end if;
 return 'true';
end;$$;
revoke all on function public.payment from public,anon,authenticated;
grant execute on function public.payment to service_role;
