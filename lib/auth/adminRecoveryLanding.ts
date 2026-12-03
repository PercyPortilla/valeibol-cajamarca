import { safeTenantAdminRedirectPath } from "./tenantAccess.ts";

export const ADMIN_RECOVERY_PENDING_KEY = "caxas:pending-admin-recovery:v1";
const MAX_RECOVERY_AGE_MS = 30 * 60 * 1000;

type PendingRecovery = { createdAt: number; tenant: string | null };

export function pendingAdminRecovery(tenant: string | null, now = Date.now()) {
  return JSON.stringify({ createdAt: now, tenant: safeTenantAdminRedirectPath(tenant) } satisfies PendingRecovery);
}

function recentPendingRecovery(value: string | null, now: number): PendingRecovery | null {
  if (!value) return null;
  try {
    const pending: unknown = JSON.parse(value);
    if (!pending || typeof pending !== "object") return null;
    const item = pending as Record<string, unknown>;
    if (typeof item.createdAt !== "number" || !Number.isFinite(item.createdAt)
      || item.createdAt > now || now - item.createdAt > MAX_RECOVERY_AGE_MS) return null;
    return { createdAt: item.createdAt, tenant: safeTenantAdminRedirectPath(
      typeof item.tenant === "string" ? item.tenant : null,
    ) };
  } catch {
    return null;
  }
}

/**
 * Supabase puede retornar a SITE_URL (/) cuando redirect_to no está autorizado.
 * Los fragmentos de recuperación son explícitos. Los códigos PKCE sin tipo
 * solo se redirigen si el usuario solicitó recuperación recientemente desde
 * este navegador, para no apropiarse de otros callbacks de autenticación.
 */
export function adminRecoveryLandingDestination(
  search: string, hash: string, pendingValue: string | null, now = Date.now(),
): string | null {
  const params = new URLSearchParams(search);
  const fragment = new URLSearchParams(hash.replace(/^#/, ""));
  const pending = recentPendingRecovery(pendingValue, now);
  const fragmentRecovery = fragment.get("type") === "recovery"
    && Boolean(fragment.get("access_token") && fragment.get("refresh_token"));
  const code = params.get("code");
  const codeRecovery = Boolean(code && (params.get("type") === "recovery" || pending));
  if (!fragmentRecovery && !codeRecovery) return null;

  const destination = new URLSearchParams({ recovery: "1" });
  if (codeRecovery && code) destination.set("code", code);
  if (pending?.tenant) destination.set("tenant", pending.tenant);
  return `/admin/activar?${destination.toString()}${fragmentRecovery ? hash : ""}`;
}
