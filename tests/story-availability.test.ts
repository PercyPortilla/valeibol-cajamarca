import test from "node:test";
import assert from "node:assert/strict";
import { storyDayAvailability, type StoryPublicDay } from "../lib/admin/storyAvailability.ts";
import type { AdminScheduleDay, AdminScheduleEntry } from "../lib/admin/schedule.ts";

const date = "2030-01-02";
const interval = (start: string, end: string) => ({ startAt: `${date}T${start}:00-05:00`, endAt: `${date}T${end}:00-05:00` });
const reservation = (status: "pending" | "confirmed" | "completed" | "cancelled", start: string, end: string): AdminScheduleEntry => ({ entryKind: "reservation", id: status, status, ...interval(start, end), customerName: null, customerPhoneE164: null, lighting: "without_lights", netHeightCm: null, hourlyRate: 30, totalAmount: 30, currency: "PEN", source: "admin", blockReason: null, internalNote: null });
const block: AdminScheduleEntry = { entryKind: "block", id: "maintenance", status: "active", ...interval("11:00", "12:00"), customerName: null, customerPhoneE164: null, lighting: null, netHeightCm: null, hourlyRate: null, totalAmount: null, currency: "PEN", source: null, blockReason: "maintenance", internalNote: null };
const day: AdminScheduleDay = { businessId: "business", bookingIncrementMinutes: 60, courtId: "court", courtName: "Cancha", date, isOpen: true, opensAt: "08:00", closesAt: "14:00", scheduleStatus: "confirmed", entries: [reservation("confirmed", "08:00", "09:00"), reservation("pending", "09:00", "10:00"), reservation("completed", "10:00", "11:00"), block, reservation("cancelled", "12:00", "13:00")] };
const published: StoryPublicDay = { isOpen: true, opensAt: "08:00", closesAt: "14:00", confirmed: true, busy: [] };
const now = new Date("2030-01-01T00:00:00Z");

test("historias excluyen reservas activas, pendientes y mantenimiento; permiten canceladas", () => {
  assert.deepEqual(storyDayAvailability(day, "America/Lima", published, false, now).slots.map(s => s.start), ["12:00", "13:00"]);
});
test("una ocupación pública adicional nunca aparece como disponible", () => {
  const actual = { ...published, busy: [{ ...interval("12:30", "13:30"), kind: "reservation" as const }] };
  assert.deepEqual(storyDayAvailability(day, "America/Lima", actual, false, now).slots, []);
});
test("sin datos públicos confiables o con horario provisional no genera disponibilidad", () => {
  assert.equal(storyDayAvailability(day, "America/Lima", undefined, false, now).provisional, true);
  assert.deepEqual(storyDayAvailability(day, "America/Lima", { ...published, closesAt: "15:00" }, false, now).slots, []);
  assert.deepEqual(storyDayAvailability({ ...day, scheduleStatus: "provisional" }, "America/Lima", published, false, now).slots, []);
});
