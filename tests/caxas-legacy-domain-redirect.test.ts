import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("el despliegue nuevo no redirige al sitio anterior", () => {
  for (const file of ["next.config.mjs","supabase/config.toml"]) {
    assert.doesNotMatch(readFileSync(file,"utf8"), /vercel[.]app/);
  }
});
