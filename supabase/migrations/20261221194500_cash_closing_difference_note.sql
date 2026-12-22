-- Todo descuadre debe quedar explicado antes del cierre inmutable.
create or replace function public.admin_close_cash_day(p_counted_cash numeric, p_closing_note text default null)
returns boolean language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_actor record; v_day date; v_expected numeric(10,2); v_note text := nullif(trim(coalesce(p_closing_note,'')), '');
begin
  select * into v_actor from public.phase6_admin_actor();
  if v_actor.user_id is null or v_actor.role not in ('owner','admin') then raise exception 'cash_access_denied' using errcode = '42501'; end if;
  if coalesce(p_counted_cash, -1) < 0 or p_counted_cash > 1000000 then raise exception 'invalid_counted_cash' using errcode = '22023'; end if;
  if char_length(coalesce(p_closing_note,'')) > 500 then raise exception 'invalid_closing_note' using errcode = '22023'; end if;
  v_day := (now() at time zone v_actor.timezone)::date;
  select cd.opening_cash + coalesce(sum(rc.amount) filter (where rc.method = 'cash' and rc.voided_at is null),0)
    into v_expected
  from public.cash_days cd left join public.reservation_collections rc on rc.cash_day_id = cd.id
  where cd.business_id = v_actor.business_id and cd.business_date = v_day and cd.status = 'open'
  group by cd.id;
  if v_expected is null then raise exception 'cash_day_not_open' using errcode = 'P0002'; end if;
  if p_counted_cash <> v_expected and v_note is null then raise exception 'closing_note_required_for_difference' using errcode = '22023'; end if;
  update public.cash_days set status = 'closed', counted_cash = p_counted_cash, closed_by = v_actor.user_id, closed_at = now(), closing_note = v_note
  where business_id = v_actor.business_id and business_date = v_day and status = 'open';
  if not found then raise exception 'cash_day_not_open' using errcode = 'P0002'; end if;
  return true;
end; $$;
