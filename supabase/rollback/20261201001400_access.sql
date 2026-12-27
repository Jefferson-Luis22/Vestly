-- Não retirar a fiscalização de um ambiente comercial por engano.
do $$begin
 if not exists(select from vestly_private.access_mode where not enforced) then
   raise exception 'Desative e confira o modo comercial antes da reversão';
 end if;
end;$$;
drop trigger access_studies on public.vestly;
drop function vestly_private.guard_studies();
drop function public.study(text,jsonb),public.rooms(text,jsonb),public.can_use_study_tools();
alter function vestly_private.study(text,jsonb) set schema public;
alter function vestly_private.rooms_with_invites(text,jsonb) set schema public;
alter function public.rooms_with_invites(text,jsonb) rename to rooms;
grant execute on function public.study(text,jsonb),public.rooms(text,jsonb) to authenticated;
