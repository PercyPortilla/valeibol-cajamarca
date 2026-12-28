import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { runInNewContext } from "node:vm";
import { webcrypto } from "node:crypto";

const testToken = "test-only-token-not-used-in-production-12345";
const reservationId = "5d16532b-c8be-4b85-a4f9-836701bc49df";
const courtId = "d86214c0-03bb-4104-a848-af70e34cbab7";
const payload = {
  businessSlug: "polideportivo-san-sebastian", courtId, date: "2030-06-25",
  start: "08:00", end: "09:00", netHeightCm: null, customerName: "QA",
  phoneE164: "+51900000000", marketingOptIn: false,
  requestToken: "a3fa7b2d-12df-4d4f-b0af-b60d5df80c43", authenticatedUserId: null,
  sport: "voley", notes: "Prueba temporal",
};

function setup(options: { authorize?: boolean; authorizeNext?: boolean; conflict?: boolean } = {}) {
  const calls: Array<{ name: string; args: Record<string, unknown> }> = [];
  let handler: (request: Request) => Promise<Response> = async () => { throw new Error("Handler not registered"); };
  const source = readFileSync("supabase/functions/public-reservation-request/index.ts", "utf8")
    .replace('import { createClient } from "npm:@supabase/supabase-js@2.117.3";', "");
  const javascript = stripTypeScriptTypes(source, { mode: "strip" });
  const createClient = () => ({ rpc: async (name: string, args: Record<string, unknown>) => {
    calls.push({ name, args });
    if (name === "validate_server_integration_secret") return { data: args.p_name === "public_booking_edge_next" ? options.authorizeNext === true : options.authorize !== false, error: null };
    if (name === "consume_public_booking_rate_limit") return { data: true, error: null };
    if (name === "create_public_reservation_request_with_details") return options.conflict
      ? { data: null, error: { code: "23P01", message: "slot_unavailable" } }
      : { data: [{ request_id: reservationId, request_status: "pending", court_id: courtId,
        start_at: "2030-06-25T13:00:00Z", end_at: "2030-06-25T14:00:00Z",
        lighting: "without_lights", net_height_cm: null, hourly_rate: 30, total_amount: 30, currency: "PEN" }], error: null };
    throw new Error(`Unexpected RPC: ${name}`);
  } });
  runInNewContext(javascript, { createClient, Request, Response, TextEncoder, crypto: webcrypto,
    Deno: { env: { get: (name: string) => name === "SUPABASE_URL" ? "https://example.invalid" : name === "SUPABASE_SERVICE_ROLE_KEY" ? "local-test-key" : undefined },
      serve: (fn: typeof handler) => { handler = fn; } } });
  return { calls, handler: (body: unknown, token = testToken) => handler(new Request("https://example.invalid", {
    method: "POST", headers: { "content-type": "application/json", "x-valeibol-server-token": token }, body: JSON.stringify(body),
  })) };
}

test("solicitud autorizada devuelve ID pendiente y envía deporte y comentario al repositorio", async () => {
  const { calls, handler } = setup();
  const response = await handler(payload);
  const data = await response.json();
  assert.equal(response.status, 201);
  assert.equal(data.requestId, reservationId);
  assert.equal(data.status, "pending");
  const booking = calls.find((call) => call.name === "create_public_reservation_request_with_details");
  assert.equal(booking?.args.p_sport, "voley");
  assert.equal(booking?.args.p_notes, "Prueba temporal");
  assert.equal(booking?.args.p_court_id, courtId);
});

test("una clave no autorizada no crea reserva", async () => {
  const { calls, handler } = setup({ authorize: false });
  const response = await handler(payload);
  assert.equal(response.status, 401);
  assert.equal(calls.some((call) => call.name === "create_public_reservation_request_with_details"), false);
});

test("una clave de reemplazo autorizada funciona sin retirar la anterior", async () => {
  const { calls, handler } = setup({ authorize: false, authorizeNext: true });
  const response = await handler(payload);
  assert.equal(response.status, 201);
  assert.equal((await response.json()).requestId, reservationId);
  assert.equal(calls.filter((call) => call.name === "validate_server_integration_secret").length, 2);
});

test("comentario excesivo y conflicto de horario no devuelven confirmación", async () => {
  const invalid = setup();
  assert.equal((await invalid.handler({ ...payload, notes: "x".repeat(501) })).status, 400);
  assert.equal(invalid.calls.some((call) => call.name === "create_public_reservation_request_with_details"), false);
  const conflict = setup({ conflict: true });
  const response = await conflict.handler(payload);
  assert.equal(response.status, 409);
  assert.equal((await response.json()).code, "slot_unavailable");
});
