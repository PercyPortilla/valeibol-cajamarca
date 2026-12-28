-- Serializa cobros, anulaciones y cierre por día de caja.
-- Validar en una base aislada antes de aplicar; no modifica datos existentes.
create or replace function public.admin_close_cash_day(p_counted_cash numeric, p_closing_note text default null)
returns boolean language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_actor record;
  v_day date;
  v_cash_day public.cash_days%rowtype;
  v_expected numeric(10,2);
  v_note text := nullif(trim(coalesce(p_closing_note, '')), '');
begin
  select * into v_actor from public.phase6_admin_actor();
  if v_actor.user_id is null or v_actor.role not in ('owner','admin') then raise exception 'cash_access_denied' using errcode = '42501'; end if;
  if coalesce(p_counted_cash, -1) < 0 or p_counted_cash > 1000000 then raise exception 'invalid_counted_cash' using errcode = '22023'; end if;
  if char_length(coalesce(p_closing_note, '')) > 500 then raise exception 'invalid_closing_note' using errcode = '22023'; end if;
  v_day := (now() at time zone v_actor.timezone)::date;
  select * into v_cash_day from public.cash_days
  where business_id = v_actor.business_id and business_date = v_day and status = 'open' for update;
  if not found then raise exception 'cash_day_not_open' using errcode = 'P0002'; end if;
  select v_cash_day.opening_cash + coalesce(sum(rc.amount), 0) into v_expected
  from public.reservation_collections rc
  where rc.cash_day_id = v_cash_day.id and rc.method = 'cash' and rc.voided_at is null;
  if p_counted_cash <> v_expected and v_note is null then raise exception 'closing_note_required_for_difference' using errcode = '22023'; end if;
  update public.cash_days set status = 'closed', counted_cash = p_counted_cash,
    closed_by = v_actor.user_id, closed_at = now(), closing_note = v_note
  where id = v_cash_day.id;
  return true;
end; $$;

create or replace function public.admin_void_reservation_collection(p_collection_id uuid, p_reason text)
returns boolean language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_actor record;
  v_cash_day_id uuid;
begin
  select * into v_actor from public.phase6_admin_actor();
  if v_actor.user_id is null or v_actor.role not in ('owner','admin') then raise exception 'cash_access_denied' using errcode = '42501'; end if;
  if char_length(trim(coalesce(p_reason,''))) not between 2 and 500 then raise exception 'invalid_void_reason' using errcode = '22023'; end if;
  select cd.id into v_cash_day_id from public.cash_days cd
  join public.reservation_collections rc on rc.cash_day_id = cd.id
  where rc.id = p_collection_id and rc.business_id = v_actor.business_id
    and cd.business_id = v_actor.business_id and cd.status = 'open'
  for update of cd;
  if not found then raise exception 'collection_not_voidable' using errcode = 'P0002'; end if;
  update public.reservation_collections set voided_at = now(), voided_by = v_actor.user_id, void_reason = trim(p_reason)
  where id = p_collection_id and business_id = v_actor.business_id and cash_day_id = v_cash_day_id and voided_at is null;
  if not found then raise exception 'collection_not_voidable' using errcode = 'P0002'; end if;
  return true;
end; $$;
