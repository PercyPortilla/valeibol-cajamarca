create table public.platform_click_hourly (
  business_id uuid not null references public.businesses(id) on delete cascade,
  day date not null,
  hour smallint not null check (hour between 0 and 23),
  action text not null check (action in ('map_open','complex_visit')),
  clicks integer not null default 0 check (clicks between 0 and 100000),
  primary key (business_id, day, hour, action)
);
alter table public.platform_click_hourly enable row level security;
revoke all on public.platform_click_hourly from public, anon, authenticated;

create function public.record_platform_click(p_business_slug text, p_action text)
returns boolean language plpgsql volatile security definer set search_path = public, pg_temp
as $$
declare v_id uuid; v_now timestamp := now() at time zone 'America/Lima';
begin
  if p_action not in ('map_open','complex_visit') or p_action is null or p_business_slug is null or length(p_business_slug)>128 then return false; end if;
  select id into v_id from public.businesses where slug=p_business_slug and is_active and configuration_status='confirmed';
  if v_id is null then return false; end if;
  insert into public.platform_click_hourly(business_id,day,hour,action,clicks)
  values(v_id,v_now::date,extract(hour from v_now)::smallint,p_action,1)
  on conflict(business_id,day,hour,action) do update set clicks=least(100000,public.platform_click_hourly.clicks+1);
  return true;
end;
$$;
revoke all on function public.record_platform_click(text,text) from public;
grant execute on function public.record_platform_click(text,text) to anon,authenticated;

create function public.get_platform_click_heatmap()
returns table(business_id uuid,business_name text,hour smallint,action text,clicks bigint)
language plpgsql stable security definer set search_path = public, pg_temp
as $$
begin
  if not public.is_platform_admin() then raise exception 'platform_admin_access_denied' using errcode='42501'; end if;
  return query
  select c.business_id,b.name,c.hour,c.action,sum(c.clicks)
  from public.platform_click_hourly c join public.businesses b on b.id=c.business_id
  where c.day >= (now() at time zone 'America/Lima')::date-29
  group by c.business_id,b.name,c.hour,c.action order by b.name,c.hour,c.action;
end;
$$;
revoke all on function public.get_platform_click_heatmap() from public,anon;
grant execute on function public.get_platform_click_heatmap() to authenticated;
