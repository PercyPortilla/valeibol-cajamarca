import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildWhatsAppChatHref, buildPublicInquiryMessage } from "../lib/whatsapp/links.ts";
test("enlace de chat usa wa.me solo con E.164 válido", () => {
  assert.equal(
    buildWhatsAppChatHref("+51911111111", "Hola, reserva confirmada"),
    "https://wa.me/51911111111?text=Hola%2C%20reserva%20confirmada",
  );
  assert.equal(buildWhatsAppChatHref("51911111111", "Hola"), null);
});

test("consulta pública precarga complejo, cancha, deporte, fecha, hora y duración sin confirmar reserva", () => {
  const details = { businessName: "Polideportivo San Sebastián", courtName: "Campo 1", sportName: "Vóley", date: "2026-12-24", start: "18:00", end: "20:00" };
  const message = buildPublicInquiryMessage(details);
  for (const line of ["Polideportivo San Sebastián", "Cancha: Campo 1", "Deporte: Vóley", "Fecha: 24/12/2026", "Horario: 18:00 a 20:00", "Duración: 2 horas", "¿Podrían confirmar disponibilidad y tarifa?"]) assert.ok(message.includes(line), line);
  assert.doesNotMatch(message, /reserva confirmada|pago confirmado/i);
  const url = new URL(buildWhatsAppChatHref("+51911111111", message)!);
  assert.equal(url.searchParams.get("text"), message);
  assert.match(buildPublicInquiryMessage({ ...details, sportName: "Fútbol" }), /Deporte: Fútbol/);
  assert.match(buildPublicInquiryMessage({ ...details, end: "19:30" }), /1 hora y 30 min/);
});

test("consulta general y pendiente no inventan fecha, horario ni reserva", () => {
  const general = buildPublicInquiryMessage({ businessName: "Mi cancha" });
  assert.doesNotMatch(general, /Cancha:|Fecha:|Horario:|Duración:/);
  const pending = buildPublicInquiryMessage({ businessName: "Mi cancha", courtName: "Campo 2", sportName: "Fútbol", date: "2026-12-25", durationHours: 2, pending: true });
  assert.match(pending, /Fecha preferida: 25\/12\/2026/);
  assert.match(pending, /Me interesan 2 horas/);
  assert.doesNotMatch(pending, /Horario:/);
  const header = readFileSync("components/platform/BusinessSiteHeader.tsx", "utf8");
  assert.match(header, /href=\{whatsappHref\}/);
  assert.doesNotMatch(header, /href=\{`tel:/);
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

