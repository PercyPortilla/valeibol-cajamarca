-- En San Sebastián una solicitud no ocupa el horario hasta su aceptación.
-- La restricción EXCLUDE del calendario protege las confirmaciones concurrentes.
create or replace function public.sync_reservation_schedule_entry()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare v_blocks boolean;
begin
  if tg_op = 'DELETE' then
    delete from public.court_schedule_entries where source_kind = 'reservation' and source_id = old.id;
    return old;
  end if;
  v_blocks := new.status in ('pending', 'confirmed', 'completed');
  if new.status = 'pending' and exists (
    select 1 from public.businesses b where b.id = new.business_id and b.slug = 'polideportivo-san-sebastian'
  ) then v_blocks := false; end if;
  insert into public.court_schedule_entries
    (business_id, court_id, source_kind, source_id, start_at, end_at, blocks_availability)
  values (new.business_id, new.court_id, 'reservation', new.id, new.start_at, new.end_at, v_blocks)
  on conflict (source_kind, source_id) do update set
    business_id = excluded.business_id, court_id = excluded.court_id,
    start_at = excluded.start_at, end_at = excluded.end_at,
    blocks_availability = excluded.blocks_availability, updated_at = now();
  return new;
end; $$;

update public.court_schedule_entries e set blocks_availability = false, updated_at = now()
from public.reservations r join public.businesses b on b.id = r.business_id
where e.source_kind = 'reservation' and e.source_id = r.id
  and b.slug = 'polideportivo-san-sebastian' and r.status = 'pending' and e.blocks_availability;

create or replace function public.get_admin_notification_reservation_details(p_notification_ids uuid[])
returns table(notification_id uuid, sport text, net_height_cm integer)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_actor record;
begin
  select * into v_actor from public.phase6_admin_actor();
  if not found then raise exception 'admin_profile_required' using errcode = '42501'; end if;
  if coalesce(cardinality(p_notification_ids), 0) > 100 then raise exception 'too_many_notification_ids' using errcode = '22023'; end if;
  return query select n.id, r.requested_sport, r.net_height_cm::integer
    from public.app_notifications n
    join public.reservations r on r.id = n.reservation_id and r.business_id = n.business_id
    where n.business_id = v_actor.business_id and n.audience = 'admin' and n.id = any(p_notification_ids);
end; $$;
revoke all on function public.get_admin_notification_reservation_details(uuid[]) from public, anon, authenticated;
grant execute on function public.get_admin_notification_reservation_details(uuid[]) to authenticated;
