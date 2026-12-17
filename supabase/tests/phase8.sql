do $$
begin
  if to_regclass('public.whatsapp_outbox') is not null or exists (select 1 from pg_trigger where tgrelid='public.reservations'::regclass and tgname='reservations_phase8_whatsapp_outbox')
    or to_regprocedure('public.phase8_enqueue_due_reminders(interval,interval)') is not null
    or to_regprocedure('public.phase8_claim_whatsapp_messages(integer)') is not null then
    raise exception 'Unexpected automated messaging';
  end if;
end $$;
