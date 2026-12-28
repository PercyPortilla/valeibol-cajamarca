import { test } from "node:test";
import assert from "node:assert/strict";
import { isSearchSlotAvailable } from "../lib/platform/searchAvailability.ts";
import type { Database } from "../lib/data/supabase/database.types.ts";

const date = "2030-01-01";
const row: Database["public"]["Functions"]["get_public_availability"]["Returns"][number] = {
  business_id: "b", business_name: "Sede", business_timezone: "America/Lima",
  court_id: "c", court_name: "Cancha", calendar_date: date, is_open: true,
  opens_at: "08:00:00", closes_at: "23:00:00", schedule_status: "confirmed", busy_intervals: [],
};
const available = (item: typeof row, time: string, increment = 60) => isSearchSlotAvailable(item, date, time, increment, 0);
test("la búsqueda exige una hora completa dentro del horario confirmado", () => {
  assert.equal(available(row, "17:00"), true);
  assert.equal(available(row, "23:00"), false);
  assert.equal(available({ ...row, schedule_status: "provisional" }, "17:00"), false);
  assert.equal(available({ ...row, is_open: false }, "17:00"), false);
});
test("reservas y bloqueos parciales impiden mostrar el intervalo como libre", () => {
  for (const kind of ["reservation", "block"] as const) {
    const busy = { ...row, busy_intervals: [{ kind, startAt: "2030-01-01T22:30:00Z", endAt: "2030-01-01T23:00:00Z" }] };
    assert.equal(available(busy, "17:00", 30), false);
    assert.equal(available(busy, "18:00", 30), true);
  }
});
test("los horarios pasados no se ofrecen", () => {
  assert.equal(isSearchSlotAvailable(row, date, "17:00", 60, Date.parse("2030-01-01T22:00:00Z")), false);
});
