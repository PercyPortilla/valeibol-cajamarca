import type { PublicBusyInterval } from "../availability.ts";
import type { Json } from "./supabase/database.types.ts";

/** Reject malformed occupancy rather than treating it as an empty schedule. */
export function parsePublicBusyIntervals(value: Json): PublicBusyInterval[] {
  if (!Array.isArray(value)) throw new Error("availability_unavailable");
  return value.map((entry) => {
    if (!entry || Array.isArray(entry) || typeof entry !== "object") throw new Error("availability_unavailable");
    const { startAt, endAt, kind } = entry;
    if (typeof startAt !== "string" || typeof endAt !== "string" || (kind !== "reservation" && kind !== "block")) {
      throw new Error("availability_unavailable");
    }
    const start = Date.parse(startAt);
    const end = Date.parse(endAt);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end) throw new Error("availability_unavailable");
    return { startAt, endAt, kind };
  });
}
