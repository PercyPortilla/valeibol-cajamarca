import test from "node:test";
import assert from "node:assert/strict";
import { cashPageHref, parseCashCursor } from "../lib/admin/cashPagination.ts";

test("el cursor de caja conserva estado, fechas y reserva al pasar a la siguiente página", () => {
  const cursor = { startAt: "2026-12-29T15:00:00.000Z", createdAt: "2026-12-01T12:00:00.000Z", id: "f6ebc91b-49f7-4277-8e77-a8373cd3d851" };
  const url = new URL(cashPageHref("completed", cursor), "http://localhost");
  assert.equal(url.pathname, "/admin/caja");
  assert.equal(url.searchParams.get("view"), "completed");
  assert.deepEqual(parseCashCursor(Object.fromEntries(url.searchParams)), cursor);
});

test("caja ignora cursores incompletos o con fechas e identificadores inválidos", () => {
  assert.equal(parseCashCursor({ cursorId: "f6ebc91b-49f7-4277-8e77-a8373cd3d851" }), null);
  assert.equal(parseCashCursor({ cursorStart: "no-es-fecha", cursorCreated: "2026-12-01", cursorId: "f6ebc91b-49f7-4277-8e77-a8373cd3d851" }), null);
  assert.equal(parseCashCursor({ cursorStart: "2026-12-01", cursorCreated: "2026-12-01", cursorId: "no-es-uuid" }), null);
  assert.equal(cashPageHref("active"), "/admin/caja?view=active");
});
