import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildWhatsAppChatHref } from "../lib/whatsapp/links.ts";
test("enlace de chat usa wa.me solo con E.164 válido", () => {
  assert.equal(
    buildWhatsAppChatHref("+51911111111", "Hola, reserva confirmada"),
    "https://wa.me/51911111111?text=Hola%2C%20reserva%20confirmada",
  );
  assert.equal(buildWhatsAppChatHref("51911111111", "Hola"), null);
});

test("admin de reservas ofrece chat directo sin exponer secretos", () => {
  const page = readFileSync("app/admin/(protected)/reservas/page.tsx", "utf8");
  assert.match(page, /buildWhatsAppChatHref/);
  assert.match(page, /Abrir chat/);
  assert.doesNotMatch(page, /WHATSAPP_ACCESS_TOKEN|WHATSAPP_PROCESSOR_SECRET|CRON_SECRET/);
});

test("flujo de reserva no ofrece marketing mientras no exista revocación", () => {
  const dialog = readFileSync("components/booking/ReservationDialog.tsx", "utf8");
  assert.doesNotMatch(dialog, /setMarketingOptIn|promociones por WhatsApp|consent-row/);
  assert.match(dialog, /marketingOptIn: false/);
});

