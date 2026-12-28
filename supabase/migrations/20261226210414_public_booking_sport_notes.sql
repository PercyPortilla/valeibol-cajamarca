-- Preserve the existing booking RPC; the detailed RPC uses the same pricing and availability rules.
alter table public.reservations add column if not exists requested_sport text;
alter table public.reservations add column if not exists customer_notes text;
create or replace function public.create_public_reservation_request_with_details(
  p_business_slug text,
  p_court_id uuid,
  p_date date,
  p_start_time time,
  p_end_time time,
  p_net_height_cm smallint,
  p_customer_name text,
  p_phone_e164 text,
  p_marketing_opt_in boolean,
  p_request_token uuid,
  p_sport text,
  p_notes text
)
returns table (
  request_id uuid,
  request_status public.reservation_status,
  court_id uuid,
  start_at timestamptz,
  end_at timestamptz,
  lighting public.lighting_mode,
  net_height_cm smallint,
  hourly_rate numeric,
  total_amount numeric,
  currency text
)
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_business public.businesses%rowtype;
  v_court public.courts%rowtype;
  v_hours public.operating_hours%rowtype;
  v_rate public.pricing_rules%rowtype;
  v_customer_id uuid;
  v_reservation public.reservations%rowtype;
  v_start_at timestamptz;
  v_end_at timestamptz;
  v_duration_minutes numeric;
  v_start_offset_minutes numeric;
  v_normalized_name text;
  v_normalized_phone text;
  v_lighting public.lighting_mode;
  v_sport_slug text;
begin
  if p_request_token is null then
    raise exception 'request_token_required' using errcode = '22023';
  end if;

  select r.* into v_reservation
  from public.reservations r
  join public.businesses b on b.id = r.business_id
  where r.request_token = p_request_token
    and b.slug = p_business_slug
  limit 1;

  if found then
    return query
    select
      v_reservation.id,
      v_reservation.status,
      v_reservation.court_id,
      v_reservation.start_at,
      v_reservation.end_at,
      v_reservation.lighting,
      v_reservation.net_height_cm,
      v_reservation.hourly_rate,
      v_reservation.total_amount,
      b.currency
    from public.businesses b
    where b.id = v_reservation.business_id;
    return;
  end if;

  v_normalized_name := regexp_replace(trim(coalesce(p_customer_name, '')), '[[:space:]]+', ' ', 'g');
  v_normalized_phone := trim(coalesce(p_phone_e164, ''));

  if char_length(v_normalized_name) < 2 or char_length(v_normalized_name) > 120 then
    raise exception 'invalid_customer_name' using errcode = '22023';
  end if;
  if v_normalized_phone !~ '^[+][1-9][0-9]{7,14}$' then
    raise exception 'invalid_phone_e164' using errcode = '22023';
  end if;
  if p_date is null or p_start_time is null or p_end_time is null or p_end_time <= p_start_time then
    raise exception 'invalid_interval' using errcode = '22023';
  end if;

  v_lighting := public.resolve_booking_lighting(p_start_time, p_end_time);

  select b.* into v_business
  from public.businesses b
  where b.slug = p_business_slug and b.is_active
  for share;
  if not found then
    raise exception 'business_not_found' using errcode = 'P0002';
  end if;

  select c.* into v_court
  from public.courts c
  where c.id = p_court_id
    and c.business_id = v_business.id
    and c.is_active
  for share;
  if not found then
    raise exception 'court_not_found' using errcode = 'P0002';
  end if;

  select s.slug into v_sport_slug
  from public.sports s
  where s.slug = p_sport and s.is_active
    and (s.id = v_court.sport_id or exists (
      select 1 from public.court_extra_sports x
      where x.court_id = v_court.id and x.business_id = v_business.id and x.sport_id = s.id
    ));
  if not found then raise exception 'sport_not_found' using errcode = '22023'; end if;
  if p_notes is not null and char_length(p_notes) > 500 then
    raise exception 'invalid_notes' using errcode = '22023';
  end if;
  if p_net_height_cm is not null and (v_sport_slug <> 'voley' or p_net_height_cm not between 180 and 250) then
    raise exception 'invalid_net_height' using errcode = '22023';
  end if;

  select oh.* into v_hours
  from public.operating_hours oh
  where oh.court_id = v_court.id
    and oh.weekday = extract(isodow from p_date)::smallint
    and p_date >= oh.effective_from
    and (oh.effective_until is null or p_date <= oh.effective_until)
  order by oh.effective_from desc
  limit 1;

  if not found or not v_hours.is_open or v_hours.opens_at is null or v_hours.closes_at is null then
    raise exception 'court_closed' using errcode = '22023';
  end if;
  if p_start_time < v_hours.opens_at or p_end_time > v_hours.closes_at then
    raise exception 'outside_operating_hours' using errcode = '22023';
  end if;

  v_duration_minutes := extract(epoch from (p_end_time - p_start_time)) / 60.0;
  v_start_offset_minutes := extract(epoch from (p_start_time - v_hours.opens_at)) / 60.0;
  if v_duration_minutes <= 0
     or mod(v_duration_minutes::numeric, v_business.booking_increment_minutes::numeric) <> 0
     or mod(v_start_offset_minutes::numeric, v_business.booking_increment_minutes::numeric) <> 0 then
    raise exception 'invalid_booking_increment' using errcode = '22023';
  end if;

  v_start_at := (p_date + p_start_time) at time zone v_business.timezone;
  v_end_at := (p_date + p_end_time) at time zone v_business.timezone;
  if v_start_at <= now() then
    raise exception 'reservation_in_past' using errcode = '22023';
  end if;

  select pr.* into v_rate
  from public.pricing_rules pr
  where pr.court_id = v_court.id
    and pr.lighting = v_lighting
    and pr.is_active
    and p_date >= pr.effective_from
    and (pr.effective_until is null or p_date <= pr.effective_until)
  order by pr.effective_from desc
  limit 1;
  if not found then
    raise exception 'pricing_not_found' using errcode = 'P0002';
  end if;

  insert into public.customers (
    business_id, full_name, phone_e164, marketing_opt_in, marketing_opt_in_at
  ) values (
    v_business.id,
    v_normalized_name,
    v_normalized_phone,
    coalesce(p_marketing_opt_in, false),
    case when coalesce(p_marketing_opt_in, false) then now() else null end
  )
  on conflict (business_id, phone_e164) where phone_e164 is not null and archived_at is null
  do update set
    full_name = excluded.full_name,
    marketing_opt_in = public.customers.marketing_opt_in or excluded.marketing_opt_in,
    marketing_opt_in_at = case
      when public.customers.marketing_opt_in then public.customers.marketing_opt_in_at
      when excluded.marketing_opt_in then excluded.marketing_opt_in_at
      else null
    end,
    updated_at = now()
  returning id into v_customer_id;

  begin
    insert into public.reservations (
      business_id, court_id, customer_id, start_at, end_at, status,
      lighting, net_height_cm, hourly_rate, total_amount, source, request_token, requested_sport, customer_notes
    ) values (
      v_business.id, v_court.id, v_customer_id, v_start_at, v_end_at, 'pending',
      v_lighting, p_net_height_cm, v_rate.hourly_rate,
      round(v_rate.hourly_rate * v_duration_minutes / 60.0, 2),
      'public_web', p_request_token, v_sport_slug, nullif(trim(p_notes), '')
    )
    returning * into v_reservation;
  exception
    when exclusion_violation then
      raise exception 'slot_unavailable' using errcode = '23P01';
    when unique_violation then
      select r.* into v_reservation
      from public.reservations r
      where r.request_token = p_request_token
      limit 1;
      if not found then
        raise;
      end if;
  end;

  return query
  select
    v_reservation.id,
    v_reservation.status,
    v_reservation.court_id,
    v_reservation.start_at,
    v_reservation.end_at,
    v_reservation.lighting,
    v_reservation.net_height_cm,
    v_reservation.hourly_rate,
    v_reservation.total_amount,
    v_business.currency;
end;
$$;


revoke all on function public.create_public_reservation_request_with_details(text, uuid, date, time, time, smallint, text, text, boolean, uuid, text, text) from public, anon, authenticated;
grant execute on function public.create_public_reservation_request_with_details(text, uuid, date, time, time, smallint, text, text, boolean, uuid, text, text) to service_role;

create or replace function public.get_admin_reservation_details(p_reservation_ids uuid[])
returns table(reservation_id uuid, sport text, notes text)
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare v_actor record;
begin
  select * into v_actor from public.phase6_admin_actor();
  if not found then raise exception 'admin_profile_required' using errcode = '42501'; end if;
  if coalesce(cardinality(p_reservation_ids), 0) > 100 then
    raise exception 'too_many_reservation_ids' using errcode = '22023';
  end if;
  return query select r.id, coalesce(s.name, r.requested_sport), r.customer_notes
    from public.reservations r
    left join public.sports s on s.slug = r.requested_sport
    where r.business_id = v_actor.business_id and r.id = any(p_reservation_ids);
end;
$$;
revoke all on function public.get_admin_reservation_details(uuid[]) from public, anon, authenticated;
grant execute on function public.get_admin_reservation_details(uuid[]) to authenticated;
