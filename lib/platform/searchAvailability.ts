import { buildSlotsFromOperatingDay, zonedLocalDateTimeToUtc } from "../availability.ts";
import { parsePublicBusyIntervals } from "../data/parsePublicBusyIntervals.ts";
import type { Database } from "../data/supabase/database.types.ts";

type Row = Database["public"]["Functions"]["get_public_availability"]["Returns"][number];

export function isSearchSlotAvailable(row: Row, date: string, time: string, increment: number, now = Date.now()) {
  if (row.calendar_date !== date || row.schedule_status !== "confirmed" || !row.is_open) return false;
  if (zonedLocalDateTimeToUtc(date, time, row.business_timezone).getTime() <= now) return false;
  const slots = buildSlotsFromOperatingDay({
    date, isOpen: row.is_open, opensAt: row.opens_at?.slice(0, 5) ?? null,
    closesAt: row.closes_at?.slice(0, 5) ?? null, scheduleStatus: row.schedule_status,
    busyIntervals: parsePublicBusyIntervals(row.busy_intervals),
  }, row.business_timezone, increment);
  const startIndex = slots.findIndex((slot) => slot.start === time);
  const needed = 60 / increment;
  if (startIndex < 0 || !Number.isInteger(needed)) return false;
  const selected = slots.slice(startIndex, startIndex + needed);
  return selected.length === needed && selected.every((slot) => slot.status === "available");
}
