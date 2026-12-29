-- Complete finished confirmed reservations for San Sebastián without creating payments.
CREATE OR REPLACE FUNCTION public.block42_audit_reservation()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_actor uuid;
  v_actor_kind text;
  v_old_court_name text;
  v_new_court_name text;
  v_event text;
begin
  select c.name into v_new_court_name from public.courts c where c.id = new.court_id;

  if tg_op = 'INSERT' then
    v_actor := coalesce(new.created_by, new.user_id);
    v_actor_kind := case
      when new.source = 'public_web' then 'customer'
      else public.block42_actor_kind(v_actor, new.business_id, new.user_id)
    end;
    insert into public.reservation_audit_events (
      business_id, reservation_id, event_type, actor_user_id, actor_kind,
      new_status, new_court_name, new_start_at, new_end_at,
      new_lighting, new_net_height_cm, new_hourly_rate, new_total_amount,
      new_customer_id, new_archived_at, created_at
    ) values (
      new.business_id, new.id, 'reservation_created', v_actor, v_actor_kind,
      new.status, v_new_court_name, new.start_at, new.end_at,
      new.lighting, new.net_height_cm, new.hourly_rate, new.total_amount,
      new.customer_id, new.archived_at, new.created_at
    );
    return new;
  end if;

  select c.name into v_old_court_name from public.courts c where c.id = old.court_id;
  if (new.closure_kind = 'request_expiration' and new.last_modified_by is null) or
     (old.status = 'confirmed' and new.status = 'completed' and new.last_modified_by is null and auth.uid() is null) then
    v_actor := null;
    v_actor_kind := 'system';
  else
    v_actor := coalesce(new.last_modified_by, new.user_id);
    v_actor_kind := public.block42_actor_kind(v_actor, new.business_id, new.user_id);
  end if;

  if old.status is distinct from new.status then
    v_event := case
      when new.status = 'confirmed' then 'reservation_confirmed'
      when new.status = 'cancelled' and new.closure_kind = 'business_rejection' then 'reservation_rejected'
      when new.status = 'cancelled' and new.closure_kind = 'customer_withdrawal' then 'reservation_withdrawn'
      when new.status = 'cancelled' and new.closure_kind = 'request_expiration' then 'reservation_expired'
      when new.status = 'cancelled' then 'reservation_cancelled'
      when new.status = 'completed' then 'reservation_completed'
      else 'reservation_details_updated'
    end;
    insert into public.reservation_audit_events (
      business_id, reservation_id, event_type, actor_user_id, actor_kind,
      old_status, new_status, old_court_name, new_court_name,
      old_start_at, new_start_at, old_end_at, new_end_at,
      old_lighting, new_lighting, old_net_height_cm, new_net_height_cm,
      old_hourly_rate, new_hourly_rate, old_total_amount, new_total_amount,
      old_customer_id, new_customer_id, old_archived_at, new_archived_at
    ) values (
      new.business_id, new.id, v_event, v_actor, v_actor_kind,
      old.status, new.status, v_old_court_name, v_new_court_name,
      old.start_at, new.start_at, old.end_at, new.end_at,
      old.lighting, new.lighting, old.net_height_cm, new.net_height_cm,
      old.hourly_rate, new.hourly_rate, old.total_amount, new.total_amount,
      old.customer_id, new.customer_id, old.archived_at, new.archived_at
    );
  end if;

  if old.court_id is distinct from new.court_id
     or old.start_at is distinct from new.start_at
     or old.end_at is distinct from new.end_at then
    insert into public.reservation_audit_events (
      business_id, reservation_id, event_type, actor_user_id, actor_kind,
      old_status, new_status, old_court_name, new_court_name,
      old_start_at, new_start_at, old_end_at, new_end_at,
      old_lighting, new_lighting, old_net_height_cm, new_net_height_cm,
      old_hourly_rate, new_hourly_rate, old_total_amount, new_total_amount,
      old_customer_id, new_customer_id, old_archived_at, new_archived_at
    ) values (
      new.business_id, new.id, 'reservation_rescheduled', v_actor, v_actor_kind,
      old.status, new.status, v_old_court_name, v_new_court_name,
      old.start_at, new.start_at, old.end_at, new.end_at,
      old.lighting, new.lighting, old.net_height_cm, new.net_height_cm,
      old.hourly_rate, new.hourly_rate, old.total_amount, new.total_amount,
      old.customer_id, new.customer_id, old.archived_at, new.archived_at
    );
  elsif old.lighting is distinct from new.lighting
     or old.net_height_cm is distinct from new.net_height_cm
     or old.hourly_rate is distinct from new.hourly_rate
     or old.total_amount is distinct from new.total_amount then
    insert into public.reservation_audit_events (
      business_id, reservation_id, event_type, actor_user_id, actor_kind,
      old_status, new_status, old_court_name, new_court_name,
      old_start_at, new_start_at, old_end_at, new_end_at,
      old_lighting, new_lighting, old_net_height_cm, new_net_height_cm,
      old_hourly_rate, new_hourly_rate, old_total_amount, new_total_amount,
      old_customer_id, new_customer_id, old_archived_at, new_archived_at
    ) values (
      new.business_id, new.id, 'reservation_details_updated', v_actor, v_actor_kind,
      old.status, new.status, v_old_court_name, v_new_court_name,
      old.start_at, new.start_at, old.end_at, new.end_at,
      old.lighting, new.lighting, old.net_height_cm, new.net_height_cm,
      old.hourly_rate, new.hourly_rate, old.total_amount, new.total_amount,
      old.customer_id, new.customer_id, old.archived_at, new.archived_at
    );
  end if;

  if old.customer_id is distinct from new.customer_id then
    insert into public.reservation_audit_events (
      business_id, reservation_id, event_type, actor_user_id, actor_kind,
      old_status, new_status, old_court_name, new_court_name,
      old_start_at, new_start_at, old_end_at, new_end_at,
      old_lighting, new_lighting, old_net_height_cm, new_net_height_cm,
      old_hourly_rate, new_hourly_rate, old_total_amount, new_total_amount,
      old_customer_id, new_customer_id, old_archived_at, new_archived_at
    ) values (
      new.business_id, new.id, 'reservation_customer_changed', v_actor, v_actor_kind,
      old.status, new.status, v_old_court_name, v_new_court_name,
      old.start_at, new.start_at, old.end_at, new.end_at,
      old.lighting, new.lighting, old.net_height_cm, new.net_height_cm,
      old.hourly_rate, new.hourly_rate, old.total_amount, new.total_amount,
      old.customer_id, new.customer_id, old.archived_at, new.archived_at
    );
  end if;

  if old.archived_at is distinct from new.archived_at then
    insert into public.reservation_audit_events (
      business_id, reservation_id, event_type, actor_user_id, actor_kind,
      old_status, new_status, old_court_name, new_court_name,
      old_start_at, new_start_at, old_end_at, new_end_at,
      old_lighting, new_lighting, old_net_height_cm, new_net_height_cm,
      old_hourly_rate, new_hourly_rate, old_total_amount, new_total_amount,
      old_customer_id, new_customer_id, old_archived_at, new_archived_at
    ) values (
      new.business_id, new.id,
      case when new.archived_at is null then 'reservation_restored' else 'reservation_archived' end,
      v_actor, v_actor_kind,
      old.status, new.status, v_old_court_name, v_new_court_name,
      old.start_at, new.start_at, old.end_at, new.end_at,
      old.lighting, new.lighting, old.net_height_cm, new.net_height_cm,
      old.hourly_rate, new.hourly_rate, old.total_amount, new.total_amount,
      old.customer_id, new.customer_id, old.archived_at, new.archived_at
    );
  end if;

  if old.user_id is distinct from new.user_id and new.user_id is not null then
    insert into public.reservation_audit_events (
      business_id, reservation_id, event_type, actor_user_id, actor_kind,
      old_status, new_status, old_court_name, new_court_name,
      old_start_at, new_start_at, old_end_at, new_end_at,
      old_lighting, new_lighting, old_net_height_cm, new_net_height_cm,
      old_hourly_rate, new_hourly_rate, old_total_amount, new_total_amount,
      old_customer_id, new_customer_id, old_archived_at, new_archived_at
    ) values (
      new.business_id, new.id, 'reservation_account_linked', new.user_id, 'customer',
      old.status, new.status, v_old_court_name, v_new_court_name,
      old.start_at, new.start_at, old.end_at, new.end_at,
      old.lighting, new.lighting, old.net_height_cm, new.net_height_cm,
      old.hourly_rate, new.hourly_rate, old.total_amount, new.total_amount,
      old.customer_id, new.customer_id, old.archived_at, new.archived_at
    );
  end if;

  return new;
end;
$function$
;
create extension if not exists pg_cron;
create or replace function private.complete_san_sebastian_finished_reservations()
returns integer
language plpgsql security invoker set search_path = ''
as $$
declare affected integer;
begin
  with candidates as (
    select r.id from public.reservations r
    join public.businesses b on b.id = r.business_id
    where b.slug = 'polideportivo-san-sebastian'
      and r.status = 'confirmed' and r.end_at <= now() and r.archived_at is null
      and not exists (select 1 from public.reservation_change_requests q where q.reservation_id = r.id and q.business_id = r.business_id and q.status = 'pending')
    for update of r skip locked
  )
  update public.reservations r
  set status = 'completed', last_modified_by = null, status_changed_at = now()
  from candidates c where r.id = c.id and r.status = 'confirmed' and r.end_at <= now();
  get diagnostics affected = row_count;
  return affected;
end;
$$;
revoke all on function private.complete_san_sebastian_finished_reservations() from public, anon, authenticated;
select cron.schedule('san-sebastian-finished-reservations', '* * * * *', 'select private.complete_san_sebastian_finished_reservations()');
select cron.schedule('san-sebastian-completion-log-cleanup', '0 4 * * 0', $job$delete from cron.job_run_details where jobid in (select jobid from cron.job where jobname in ('san-sebastian-finished-reservations','san-sebastian-completion-log-cleanup')) and end_time < now() - interval '7 days'$job$);
