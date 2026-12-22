-- Executar exclusivamente na pilha isolada, sem dados reais.
begin;
select gen_random_uuid() as buyer, gen_random_uuid() as other_user \gset
insert into auth.users(id) values (:'buyer'),(:'other_user');
update vestly_private.access_mode set enforced=true;
select set_config('request.jwt.claim.sub',:'buyer',true) is not null;
select set_config('request.jwt.claims',jsonb_build_object('sub',:'buyer')::text,true) is not null;
set local role authenticated;
do $$begin
 if public.can_use_study_tools() then raise exception 'Acesso sem pedido';end if;
 begin
  insert into public.vestly(payload) values('{"rows":[]}');
  raise exception 'Gravação indevida';
 exception when sqlstate 'PT403' then null;end;
 begin
  perform public.study('start','{}');
  raise exception 'Cronômetro liberado';
 exception when sqlstate 'PT403' then null;end;
 begin
  perform public.rooms('create','{}');
  raise exception 'Sala liberada';
 exception when sqlstate 'PT403' then null;end;
 begin
  update vestly_private.access_mode set enforced=false;
  raise exception 'Alteração indevida';
 exception when insufficient_privilege then null;end;
end;$$;
reset role;
select public.payment('reserve',jsonb_build_object('buyer',:'buyer','total',15990))->>'id' as oid \gset
set local role authenticated;
do $$begin
 if public.can_use_study_tools() then raise exception 'Pedido pendente liberado';end if;
end;$$;
reset role;
select jsonb_build_object('buyer',:'buyer','id',:'oid','total',15990,'currency','BRL',
 'payment','87140932315991773454','status','approved','stamp','2026-01-01') as event \gset
select public.payment('event',:'event'::jsonb);
set local role authenticated;
insert into public.vestly(payload) values('{"rows":[]}');
update public.vestly set version=2;
select public.rooms('create','{"title":"Estudo","nick":"A"}') is not null;
select public.study('start',jsonb_build_object('sub','A','zone','UTC','id',gen_random_uuid(),'limit',15)) is not null;
select set_config('request.jwt.claim.sub',:'other_user',true) is not null;
select set_config('request.jwt.claims',jsonb_build_object('sub',:'other_user')::text,true) is not null;
do $$begin
 if public.can_use_study_tools() or exists(select from public.vestly) then raise exception 'Conta cruzada'; end if;
end;$$;
reset role;
select set_config('request.jwt.claim.sub',:'buyer',true) is not null;
select set_config('request.jwt.claims',jsonb_build_object('sub',:'buyer')::text,true) is not null;
select public.payment('event',:'event'::jsonb||'{"stamp":"2026-01-02","status":"in_mediation"}');
do $$begin
 if public.can_use_study_tools() then raise exception 'Contestação liberada'; end if;
end;$$;
select public.payment('event',:'event'::jsonb||'{"stamp":"2026-01-03"}');
do $$begin
 if not public.can_use_study_tools() then raise exception 'Reaprovação recusada'; end if;
end;$$;
select public.payment('event',:'event'::jsonb||'{"stamp":"2026-01-04","status":"refunded"}');
select public.payment('event',:'event'::jsonb);
set local role authenticated;
do $$begin
 if public.can_use_study_tools() or not exists(select from public.vestly where version=2) then
  raise exception 'Reembolso ou leitura incorreta';
 end if;
 begin
  update public.vestly set version=3;
  raise exception 'Gravação após reembolso';
 exception when sqlstate 'PT403' then null;end;
end;$$;
rollback;
