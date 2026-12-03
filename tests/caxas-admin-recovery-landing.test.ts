import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  ADMIN_RECOVERY_PENDING_KEY,
  adminRecoveryLandingDestination,
  pendingAdminRecovery,
} from "../lib/auth/adminRecoveryLanding.ts";

test("recuperación implícita desde la portada abre la pantalla de nueva contraseña", () => {
  const hash = "#access_token=example&refresh_token=example2&type=recovery";
  assert.equal(adminRecoveryLandingDestination("", hash, null), `/admin/activar?recovery=1${hash}`);
});

test("un código PKCE requiere intento reciente y conserva el negocio hijo autorizado", () => {
  const now = 1800000000000;
  const tenant = "/complejo/valeibol-cajamarca/administrar";
  const pending = pendingAdminRecovery(tenant, now - 1000);
  assert.equal(adminRecoveryLandingDestination("?code=abc123", "", pending, now),
    "/admin/activar?recovery=1&code=abc123&tenant=%2Fcomplejo%2Fvaleibol-cajamarca%2Fadministrar");
  assert.equal(adminRecoveryLandingDestination("?code=abc123", "", pending, now + 31 * 60 * 1000), null);
  assert.equal(adminRecoveryLandingDestination("?code=abc123", "", null, now), null);
  assert.equal(adminRecoveryLandingDestination("?code=abc123&type=recovery", "", null, now),
    "/admin/activar?recovery=1&code=abc123");
});

test("nunca trata parámetros ajenos ni rutas externas como recuperación autorizada", () => {
  const now = 1800000000000;
  assert.equal(adminRecoveryLandingDestination("?next=https://evil.test", "", null, now), null);
  assert.equal(adminRecoveryLandingDestination("", "#access_token=example&type=recovery", null, now), null);
  const unsafe = pendingAdminRecovery("//evil.test", now);
  assert.equal(adminRecoveryLandingDestination("?code=example", "", unsafe, now),
    "/admin/activar?recovery=1&code=example");
});

test("formulario real almacena la recuperación sin guardar correo y portada enruta", () => {
  const login = readFileSync("components/admin/AdminLoginForm.tsx", "utf8");
  const home = readFileSync("components/platform/HomeSportExperience.tsx", "utf8");
  assert.match(login, /window\.localStorage\.setItem\(ADMIN_RECOVERY_PENDING_KEY, pendingAdminRecovery\(tenantTarget\)\)/);
  assert.match(home, /adminRecoveryLandingDestination\(window\.location\.search, window\.location\.hash, pending\)/);
  assert.match(home, /window\.location\.replace\(destination\)/);
  assert.equal(ADMIN_RECOVERY_PENDING_KEY, "caxas:pending-admin-recovery:v1");
});
