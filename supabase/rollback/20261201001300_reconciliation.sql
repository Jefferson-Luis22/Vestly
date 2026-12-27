-- Preservar resultados e restrições para uma futura reaplicação.
drop view vestly_private.payment_review;
drop function public.finish_payment_check(jsonb,text);
drop function public.next_payment_check(uuid);
