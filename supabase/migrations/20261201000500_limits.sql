create table vestly_private.usage(owner uuid references auth.users on delete cascade, feature text,day date,n int not null,primary key(owner,feature,day));
create function public.take_quota(u uuid,feature_name text,maximum int) returns boolean language sql security definer set search_path='' as $$
with used as(insert into vestly_private.usage values(u,feature_name,current_date,1)
 on conflict(owner,feature,day) do update set n=vestly_private.usage.n+1 where vestly_private.usage.n<maximum returning 1)
 select exists(select from used)
$$;
revoke all on function public.take_quota from public,anon,authenticated;
grant execute on function public.take_quota to service_role;
