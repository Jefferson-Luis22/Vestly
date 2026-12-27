-- Pausar novas preferências e conciliar pagamentos antes deste rollback.
-- Não reabrir vendas na versão anterior. Preservar o histórico privado de tentativas.
begin;
drop function public.payment(text,jsonb);
drop function public.shop(text,jsonb);
drop function public.has_lifetime_access();
drop index vestly_private.one_approved_per_buyer;
alter table vestly_private.orders drop column preparing_until, drop column lease;
alter function vestly_private.payment(text,jsonb) set schema public;
alter function vestly_private.shop(text,jsonb) set schema public;
grant execute on function public.payment(text,jsonb) to service_role;
grant execute on function public.shop(text,jsonb) to authenticated;
commit;
