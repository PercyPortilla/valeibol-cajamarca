create table if not exists private.customer_archive_events (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  customer_id uuid not null,
  actor_id uuid not null,
  reason text not null,
  created_at timestamptz not null default now()
);
alter table private.customer_archive_events enable row level security;
revoke all on private.customer_archive_events from public, anon, authenticated;

create or replace function public.admin_archive_customer(p_customer_id uuid, p_reason text)
returns boolean language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_actor record;
begin
  select * into v_actor from public.phase6_admin_actor();
  if not found or v_actor.role not in ('owner', 'admin') then raise exception 'customer_archive_access_denied' using errcode = '42501'; end if;
  if char_length(trim(coalesce(p_reason, ''))) not between 2 and 500 then raise exception 'invalid_archive_reason' using errcode = '22023'; end if;
  perform 1 from public.customers c where c.id = p_customer_id and c.business_id = v_actor.business_id and c.archived_at is null for update;
  if not found then raise exception 'customer_not_found' using errcode = 'P0002'; end if;
  if exists (select 1 from public.reservations r where r.customer_id = p_customer_id and r.business_id = v_actor.business_id and r.status in ('pending', 'confirmed')) then
    raise exception 'customer_has_active_reservations' using errcode = '23514';
  end if;
  update public.customers set archived_at = now() where id = p_customer_id and business_id = v_actor.business_id;
  insert into private.customer_archive_events (business_id, customer_id, actor_id, reason) values (v_actor.business_id, p_customer_id, v_actor.user_id, trim(p_reason));
  return true;
end; $$;
revoke all on function public.admin_archive_customer(uuid,text) from public, anon, authenticated;
grant execute on function public.admin_archive_customer(uuid,text) to authenticated;
