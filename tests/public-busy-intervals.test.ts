import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePublicBusyIntervals } from "../lib/data/parsePublicBusyIntervals.ts";

test("conserva intervalos válidos y acepta una agenda sin ocupación", () => {
  const interval = { startAt: "2030-01-01T18:00:00Z", endAt: "2030-01-01T19:00:00Z", kind: "reservation" };
  assert.deepEqual(parsePublicBusyIntervals([]), []);
  assert.deepEqual(parsePublicBusyIntervals([interval]), [interval]);
});

test("rechaza datos ocupados malformados en lugar de mostrarlos libres", () => {
  for (const input of [null, {}, [null], [{ kind: "block", startAt: "inválida", endAt: "2030-01-01T19:00:00Z" }], [{ kind: "block", startAt: "2030-01-01T20:00:00Z", endAt: "2030-01-01T19:00:00Z" }]]) {
    assert.throws(() => parsePublicBusyIntervals(input), /availability_unavailable/);
  }
});
