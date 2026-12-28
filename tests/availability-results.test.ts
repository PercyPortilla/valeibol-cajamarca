import test from "node:test";
import assert from "node:assert/strict";
import { collectAvailableCourtIds } from "../lib/platform/availabilityResults.ts";

test("un complejo con fallo no oculta los horarios verificados de otras sedes", () => {
  const result = collectAvailableCourtIds([
    { status: "fulfilled", value: ["cancha-1"] },
    { status: "rejected", reason: new Error("sin conexión") },
    { status: "fulfilled", value: [] },
  ]);
  assert.deepEqual([...result.available], ["cancha-1"]);
  assert.equal(result.failedCount, 1);
});

test("si fallan todas las sedes se informa error, no una búsqueda sin coincidencias", () => {
  assert.throws(() => collectAvailableCourtIds([{ status: "rejected", reason: "error" }]), /availability_unavailable/);
  assert.equal(collectAvailableCourtIds([]).failedCount, 0);
});
