-- Cobros internos y caja diaria. No procesa dinero ni integra una pasarela.
-- Se mantiene separado de reservation_payments, que es el historial legado de reportes del cliente.

do $$
begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace where n.nspname = 'public' and t.typname = 'cash_day_status') then
    create type public.cash_day_status as enum ('open', 'closed');
  end if;
end
$$;

create table if not exists public.cash_days (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  business_date date not null,
  status public.cash_day_status not null default 'open',
  opening_cash numeric(10,2) not null default 0 check (opening_cash >= 0),
  opened_by uuid not null references auth.users(id) on delete restrict,
  opened_at timestamptz not null default now(),
  counted_cash numeric(10,2),
  closed_by uuid references auth.users(id) on delete restrict,
  closed_at timestamptz,
  closing_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, business_date),
  check ((status = 'open' and counted_cash is null and closed_by is null and closed_at is null) or (status = 'closed' and counted_cash is not null and closed_by is not null and closed_at is not null)),
  check (closing_note is null or char_length(closing_note) between 2 and 500)
);

create table if not exists public.reservation_collections (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  reservation_id uuid not null references public.reservations(id) on delete restrict,
  cash_day_id uuid not null references public.cash_days(id) on delete restrict,
  method public.payment_method not null check (method in ('cash', 'yape', 'plin')),
  amount numeric(10,2) not null check (amount > 0),
  currency text not null check (char_length(currency) = 3),
  collected_at timestamptz not null default now(),
  registered_by uuid not null references auth.users(id) on delete restrict,
  note text,
  voided_at timestamptz,
  voided_by uuid references auth.users(id) on delete restrict,
  void_reason text,
  created_at timestamptz not null default now(),
  check (note is null or char_length(note) <= 500),
  check ((voided_at is null and voided_by is null and void_reason is null) or (voided_at is not null and voided_by is not null and char_length(trim(coalesce(void_reason, ''))) between 2 and 500))
);

create index if not exists cash_days_business_date_idx on public.cash_days (business_id, business_date desc);
create index if not exists reservation_collections_reservation_idx on public.reservation_collections (reservation_id, created_at desc);
create index if not exists reservation_collections_cash_day_idx on public.reservation_collections (cash_day_id, created_at desc);

create trigger cash_days_set_updated_at before update on public.cash_days for each row execute function public.set_updated_at();

alter table public.cash_days enable row level security;
alter table public.reservation_collections enable row level security;
revoke all on public.cash_days, public.reservation_collections from anon, authenticated;

create or replace function public.admin_open_cash_day(p_opening_cash numeric default 0)
returns uuid language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_actor record; v_day date; v_cash_day public.cash_days%rowtype;
begin
  select * into v_actor from public.phase6_admin_actor();
  if v_actor.user_id is null or v_actor.role not in ('owner','admin') then raise exception 'cash_access_denied' using errcode = '42501'; end if;
  if coalesce(p_opening_cash, -1) < 0 or coalesce(p_opening_cash, 0) > 1000000 then raise exception 'invalid_opening_cash' using errcode = '22023'; end if;
  v_day := (now() at time zone v_actor.timezone)::date;
  select * into v_cash_day from public.cash_days where business_id = v_actor.business_id and business_date = v_day for update;
  if found then
    if v_cash_day.status = 'closed' then raise exception 'cash_day_already_closed' using errcode = '22023'; end if;
    return v_cash_day.id;
  end if;
  insert into public.cash_days (business_id, business_date, opening_cash, opened_by)
  values (v_actor.business_id, v_day, coalesce(p_opening_cash, 0), v_actor.user_id) returning id into v_cash_day.id;
  return v_cash_day.id;
end; $$;

create or replace function public.admin_register_reservation_collection(
  p_reservation_id uuid, p_amount numeric, p_method public.payment_method, p_note text default null
) returns uuid language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_actor record; v_day date; v_cash_day public.cash_days%rowtype; v_reservation public.reservations%rowtype; v_paid numeric(10,2); v_id uuid;
begin
  select * into v_actor from public.phase6_admin_actor();
  if v_actor.user_id is null then raise exception 'cash_access_denied' using errcode = '42501'; end if;
  if p_method not in ('cash','yape','plin') then raise exception 'invalid_collection_method' using errcode = '22023'; end if;
  if coalesce(p_amount, 0) <= 0 or p_amount > 1000000 then raise exception 'invalid_collection_amount' using errcode = '22023'; end if;
  if char_length(coalesce(p_note, '')) > 500 then raise exception 'invalid_collection_note' using errcode = '22023'; end if;
  v_day := (now() at time zone v_actor.timezone)::date;
  select * into v_cash_day from public.cash_days where business_id = v_actor.business_id and business_date = v_day and status = 'open' for update;
  if not found then raise exception 'cash_day_not_open' using errcode = '22023'; end if;
  select * into v_reservation from public.reservations where id = p_reservation_id and business_id = v_actor.business_id and status in ('pending','confirmed','completed') for update;
  if not found then raise exception 'reservation_not_collectable' using errcode = 'P0002'; end if;
  select coalesce(sum(amount), 0) into v_paid from public.reservation_collections where reservation_id = v_reservation.id and voided_at is null;
  if v_paid + p_amount > v_reservation.total_amount then raise exception 'collection_exceeds_reservation_total' using errcode = '22023'; end if;
  insert into public.reservation_collections (business_id, reservation_id, cash_day_id, method, amount, currency, registered_by, note)
  values (v_actor.business_id, v_reservation.id, v_cash_day.id, p_method, p_amount, v_actor.currency, v_actor.user_id, nullif(trim(coalesce(p_note,'')), '')) returning id into v_id;
  return v_id;
end; $$;

create or replace function public.admin_void_reservation_collection(p_collection_id uuid, p_reason text)
returns boolean language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_actor record;
begin
  select * into v_actor from public.phase6_admin_actor();
  if v_actor.user_id is null or v_actor.role not in ('owner','admin') then raise exception 'cash_access_denied' using errcode = '42501'; end if;
  if char_length(trim(coalesce(p_reason,''))) not between 2 and 500 then raise exception 'invalid_void_reason' using errcode = '22023'; end if;
  update public.reservation_collections rc set voided_at = now(), voided_by = v_actor.user_id, void_reason = trim(p_reason)
  from public.cash_days cd
  where rc.id = p_collection_id and rc.business_id = v_actor.business_id and rc.cash_day_id = cd.id and cd.status = 'open' and rc.voided_at is null;
  if not found then raise exception 'collection_not_voidable' using errcode = 'P0002'; end if;
  return true;
end; $$;

create or replace function public.admin_close_cash_day(p_counted_cash numeric, p_closing_note text default null)
returns boolean language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_actor record; v_day date;
begin
  select * into v_actor from public.phase6_admin_actor();
  if v_actor.user_id is null or v_actor.role not in ('owner','admin') then raise exception 'cash_access_denied' using errcode = '42501'; end if;
  if coalesce(p_counted_cash, -1) < 0 or p_counted_cash > 1000000 then raise exception 'invalid_counted_cash' using errcode = '22023'; end if;
  if char_length(coalesce(p_closing_note,'')) > 500 then raise exception 'invalid_closing_note' using errcode = '22023'; end if;
  v_day := (now() at time zone v_actor.timezone)::date;
  update public.cash_days set status = 'closed', counted_cash = p_counted_cash, closed_by = v_actor.user_id, closed_at = now(), closing_note = nullif(trim(coalesce(p_closing_note,'')), '')
  where business_id = v_actor.business_id and business_date = v_day and status = 'open';
  if not found then raise exception 'cash_day_not_open' using errcode = 'P0002'; end if;
  return true;
end; $$;

create or replace function public.get_admin_cash_day(p_day date default null)
returns table (cash_day_id uuid, business_date date, cash_status public.cash_day_status, opening_cash numeric, counted_cash numeric, expected_cash numeric, cash_total numeric, yape_total numeric, plin_total numeric, total_collected numeric, cash_difference numeric, opened_at timestamptz, closed_at timestamptz, closing_note text)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_actor record; v_day date;
begin
  select * into v_actor from public.phase6_admin_actor();
  if v_actor.user_id is null then raise exception 'cash_access_denied' using errcode = '42501'; end if;
  v_day := coalesce(p_day, (now() at time zone v_actor.timezone)::date);
  return query
  select cd.id, cd.business_date, cd.status, cd.opening_cash, cd.counted_cash,
    cd.opening_cash + coalesce(sum(rc.amount) filter (where rc.method = 'cash' and rc.voided_at is null),0),
    coalesce(sum(rc.amount) filter (where rc.method = 'cash' and rc.voided_at is null),0),
    coalesce(sum(rc.amount) filter (where rc.method = 'yape' and rc.voided_at is null),0),
    coalesce(sum(rc.amount) filter (where rc.method = 'plin' and rc.voided_at is null),0),
    coalesce(sum(rc.amount) filter (where rc.voided_at is null),0),
    case when cd.counted_cash is null then null else cd.counted_cash - (cd.opening_cash + coalesce(sum(rc.amount) filter (where rc.method = 'cash' and rc.voided_at is null),0)) end,
    cd.opened_at, cd.closed_at, cd.closing_note
  from public.cash_days cd left join public.reservation_collections rc on rc.cash_day_id = cd.id
  where cd.business_id = v_actor.business_id and cd.business_date = v_day
  group by cd.id;
end; $$;

create or replace function public.get_admin_cash_collections(p_day date default null, p_limit integer default 100)
returns table (collection_id uuid, reservation_id uuid, customer_name text, court_name text, method public.payment_method, amount numeric, currency text, collected_at timestamptz, note text, voided_at timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_actor record; v_day date;
begin
  select * into v_actor from public.phase6_admin_actor();
  if v_actor.user_id is null then raise exception 'cash_access_denied' using errcode = '42501'; end if;
  v_day := coalesce(p_day, (now() at time zone v_actor.timezone)::date);
  return query select rc.id, rc.reservation_id, c.full_name, court.name, rc.method, rc.amount, rc.currency, rc.collected_at, rc.note, rc.voided_at
  from public.reservation_collections rc join public.cash_days cd on cd.id = rc.cash_day_id join public.reservations r on r.id = rc.reservation_id
  left join public.customers c on c.id = r.customer_id join public.courts court on court.id = r.court_id
  where rc.business_id = v_actor.business_id and cd.business_date = v_day
  order by rc.collected_at desc limit greatest(1, least(coalesce(p_limit,100),500));
end; $$;

revoke all on function public.admin_open_cash_day(numeric), public.admin_register_reservation_collection(uuid,numeric,public.payment_method,text), public.admin_void_reservation_collection(uuid,text), public.admin_close_cash_day(numeric,text), public.get_admin_cash_day(date), public.get_admin_cash_collections(date,integer) from public, anon;
grant execute on function public.admin_open_cash_day(numeric), public.admin_register_reservation_collection(uuid,numeric,public.payment_method,text), public.admin_void_reservation_collection(uuid,text), public.admin_close_cash_day(numeric,text), public.get_admin_cash_day(date), public.get_admin_cash_collections(date,integer) to authenticated;

comment on table public.cash_days is 'Una caja por negocio y fecha local. El cierre no se reabre: las correcciones se registran antes de cerrar.';
comment on table public.reservation_collections is 'Libro interno de cobros parciales o totales, ligado a reservas y a la caja diaria. No es una pasarela de pago.';
