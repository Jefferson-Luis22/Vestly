-- Manual rollback only. Restore reusable links with NEW codes, never revive an invitation.
begin;
drop function public.rooms(text,jsonb);
alter function vestly_private.rooms(text,jsonb) set schema public;
grant execute on function public.rooms(text,jsonb) to authenticated;
alter table vestly_private.rooms disable row level security;
alter table vestly_private.members disable row level security;
drop index vestly_private.members_person;
drop index vestly_private.finished_study;
update vestly_private.rooms set invite=gen_random_uuid();
alter table vestly_private.rooms drop column invite_until;
commit;
