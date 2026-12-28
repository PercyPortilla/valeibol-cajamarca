import type { AdminReservationCursor } from "../data/repositories/adminReservationRepository.ts";

export type CashSearchParams = { view?: string; cursorStart?: string; cursorCreated?: string; cursorId?: string };
export type CashReservationView = "active" | "completed";

export function parseCashCursor(params: CashSearchParams): AdminReservationCursor | null {
  if (!params.cursorStart || !params.cursorCreated || !params.cursorId) return null;
  const start = new Date(params.cursorStart);
  const created = new Date(params.cursorCreated);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(created.getTime()) || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(params.cursorId)) return null;
  return { startAt: start.toISOString(), createdAt: created.toISOString(), id: params.cursorId.toLowerCase() };
}

export function cashPageHref(view: CashReservationView, cursor?: AdminReservationCursor | null) {
  const params = new URLSearchParams({ view });
  if (cursor) {
    params.set("cursorStart", cursor.startAt);
    params.set("cursorCreated", cursor.createdAt);
    params.set("cursorId", cursor.id);
  }
  return `/admin/caja?${params.toString()}`;
}
