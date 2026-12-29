import { buildAdminBoardSlots, type AdminScheduleDay } from "./schedule.ts";
import { zonedLocalDateTimeToUtc, type PublicBusyInterval } from "../availability.ts";

export type StoryPublicDay = { isOpen: boolean; opensAt: string | null; closesAt: string | null; confirmed: boolean; busy: PublicBusyInterval[] };

export function storyDayAvailability(day: AdminScheduleDay, timezone: string, published: StoryPublicDay | undefined, local: boolean, now = new Date()) {
  const provisional = day.scheduleStatus !== "confirmed" || (!local && (!published || !published.confirmed || published.isOpen !== day.isOpen || published.opensAt !== day.opensAt || published.closesAt !== day.closesAt));
  const slots = !provisional ? buildAdminBoardSlots(day, timezone, now).filter(slot => {
    if (slot.status !== "available") return false;
    const start = zonedLocalDateTimeToUtc(day.date, slot.start, timezone).getTime();
    const end = zonedLocalDateTimeToUtc(day.date, slot.end, timezone).getTime();
    return !published?.busy.some(interval => new Date(interval.startAt).getTime() < end && new Date(interval.endAt).getTime() > start);
  }).map(slot => ({ start: slot.start, end: slot.end })) : [];
  return { provisional, slots };
}
