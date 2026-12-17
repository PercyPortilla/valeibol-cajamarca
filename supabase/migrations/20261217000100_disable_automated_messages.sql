-- Garantiza que una instalación nueva no contenga automatización de WhatsApp.
do $$
begin
  if to_regclass('public.whatsapp_outbox') is not null or
     to_regprocedure('public.phase8_claim_whatsapp_messages(integer)') is not null then
    raise exception 'Unexpected automated messaging infrastructure';
  end if;
end $$;
