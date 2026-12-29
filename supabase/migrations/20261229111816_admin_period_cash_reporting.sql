create or replace function public.get_admin_cash_period(p_from date, p_to date)
returns table(business_date date, cash_total numeric, yape_total numeric, plin_total numeric, total_collected numeric)
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_actor record;
begin
  select * into v_actor from public.phase6_admin_actor();
  if v_actor.user_id is null then raise exception 'cash_access_denied' using errcode = '42501'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then raise exception 'invalid_date_range' using errcode = '22023'; end if;
  return query
  select cd.business_date,
    coalesce(sum(rc.amount) filter (where rc.method = 'cash' and rc.voided_at is null),0),
    coalesce(sum(rc.amount) filter (where rc.method = 'yape' and rc.voided_at is null),0),
    coalesce(sum(rc.amount) filter (where rc.method = 'plin' and rc.voided_at is null),0),
    coalesce(sum(rc.amount) filter (where rc.voided_at is null),0)
  from public.cash_days cd left join public.reservation_collections rc on rc.cash_day_id = cd.id
  where cd.business_id = v_actor.business_id and cd.business_date between p_from and p_to
  group by cd.business_date order by cd.business_date;
end;
$$;
revoke all on function public.get_admin_cash_period(date,date) from public, anon;
grant execute on function public.get_admin_cash_period(date,date) to authenticated;
