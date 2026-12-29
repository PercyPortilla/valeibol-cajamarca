create or replace function public.consume_public_booking_rate_limit(
  p_business_slug text,
  p_fingerprint_hash text,
  p_limit integer default 12
)
returns boolean
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_business_id uuid;
  v_window timestamptz;
  v_attempts integer;
begin
  if p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'invalid_rate_limit' using errcode = '22023';
  end if;

  if p_fingerprint_hash is null
     or char_length(p_fingerprint_hash) < 32
     or char_length(p_fingerprint_hash) > 128
     or p_fingerprint_hash !~ '^[a-f0-9]+$' then
    raise exception 'invalid_fingerprint' using errcode = '22023';
  end if;

  select id into v_business_id
  from public.businesses
  where slug = p_business_slug
    and is_active
  limit 1;

  if v_business_id is null then
    raise exception 'business_not_found' using errcode = 'P0002';
  end if;

  -- Ventanas fijas de 15 minutos.
  v_window := to_timestamp(floor(extract(epoch from now()) / 900) * 900);

  insert into public.public_booking_rate_limits (
    business_id, fingerprint_hash, window_start, attempts
  ) values (
    v_business_id, p_fingerprint_hash, v_window, 1
  )
  on conflict (business_id, fingerprint_hash, window_start)
  do update set
    attempts = public.public_booking_rate_limits.attempts + 1,
    updated_at = now()
  returning attempts into v_attempts;

  -- Limpieza oportunista; no afecta la decisión actual.
  delete from public.public_booking_rate_limits
  where updated_at < now() - interval '2 days';

  return v_attempts <= least(p_limit, 5);
end;
$$;

create or replace function public.enforce_public_booking_customer_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_recent integer;
  v_pending integer;
begin
  if new.source <> 'public_web' or new.customer_id is null then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(new.business_id::text || ':' || new.customer_id::text, 0));
  if exists (select 1 from public.reservations r
    where r.business_id = new.business_id and r.customer_id = new.customer_id
      and r.court_id = new.court_id and r.start_at = new.start_at and r.end_at = new.end_at
      and r.status in ('pending','confirmed')) then
    raise exception 'public_customer_rate_limited' using errcode = 'P0001';
  end if;
  select count(*) into v_pending from public.reservations r
    where r.business_id = new.business_id and r.customer_id = new.customer_id
      and r.source = 'public_web' and r.status = 'pending' and r.start_at > now();
  if v_pending >= 3 then
    raise exception 'public_customer_rate_limited' using errcode = 'P0001';
  end if;
  select count(*) into v_recent
  from public.reservations r
  where r.business_id = new.business_id
    and r.customer_id = new.customer_id
    and r.source = 'public_web'
    and r.created_at >= now() - interval '1 hour';

  if v_recent >= 5 then
    raise exception 'public_customer_rate_limited' using errcode = 'P0001';
  end if;

  return new;
end;
$$;
