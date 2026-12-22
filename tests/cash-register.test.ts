import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const migration = readFileSync("supabase/migrations/20261221193000_cash_register_daily_collections.sql", "utf8");
const closing = readFileSync("supabase/migrations/20261221194500_cash_closing_difference_note.sql", "utf8");
const panel = readFileSync("components/admin/AdminCashRegister.tsx", "utf8");

test("caja diaria conserva cobros parciales por reserva y separa métodos", () => {
  assert.match(migration, /create table if not exists public\.cash_days/i);
  assert.match(migration, /create table if not exists public\.reservation_collections/i);
  assert.match(migration, /method in \('cash', 'yape', 'plin'\)/i);
  assert.match(migration, /collection_exceeds_reservation_total/i);
  assert.match(panel, /Efectivo/);
  assert.match(panel, /Yape/);
  assert.match(panel, /Plin/);
});

test("cierre conserva auditoría y exige explicación ante un descuadre", () => {
  assert.match(migration, /alter table public\.cash_days enable row level security/i);
  assert.match(migration, /revoke all on public\.cash_days, public\.reservation_collections from anon, authenticated/i);
  assert.match(migration, /admin_void_reservation_collection/i);
  assert.match(closing, /closing_note_required_for_difference/i);
  assert.match(closing, /status = 'closed'/i);
});
