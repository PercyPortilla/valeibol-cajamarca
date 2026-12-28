-- Read-only tenant-scoped details. The collection RPC remains authoritative.
create or replace function public.get_admin_reservation_balances(p_reservation_ids uuid[])
returns table(reservation_id uuid, paid_amount numeric, remaining_amount numeric)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_actor record;
begin
  select * into v_actor from public.phase6_admin_actor();
  if not found then raise exception 'admin_profile_required' using errcode = '42501'; end if;
  if coalesce(cardinality(p_reservation_ids), 0) > 100 then raise exception 'too_many_reservation_ids' using errcode = '22023'; end if;
  return query select r.id, coalesce(sum(c.amount) filter (where c.voided_at is null),0),
    greatest(r.total_amount - coalesce(sum(c.amount) filter (where c.voided_at is null),0),0)
    from public.reservations r left join public.reservation_collections c on c.reservation_id=r.id and c.business_id=r.business_id
    where r.business_id=v_actor.business_id and r.id=any(p_reservation_ids)
    group by r.id,r.total_amount;
end; $$;
revoke all on function public.get_admin_reservation_balances(uuid[]) from public,anon,authenticated;
grant execute on function public.get_admin_reservation_balances(uuid[]) to authenticated;

create or replace function public.get_admin_notification_customers(p_notification_ids uuid[])
returns table(notification_id uuid, customer_name text)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_actor record;
begin
  select * into v_actor from public.phase6_admin_actor();
  if not found then raise exception 'admin_profile_required' using errcode = '42501'; end if;
  if coalesce(cardinality(p_notification_ids), 0) > 100 then raise exception 'too_many_notification_ids' using errcode = '22023'; end if;
  return query select n.id, c.full_name from public.app_notifications n
    join public.reservations r on r.id=n.reservation_id and r.business_id=n.business_id
    left join public.customers c on c.id=r.customer_id and c.business_id=n.business_id
    where n.business_id=v_actor.business_id and n.audience='admin' and n.id=any(p_notification_ids);
end; $$;
revoke all on function public.get_admin_notification_customers(uuid[]) from public,anon,authenticated;
grant execute on function public.get_admin_notification_customers(uuid[]) to authenticated;
