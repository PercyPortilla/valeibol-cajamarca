import { isSearchSlotAvailable } from "@/lib/platform/searchAvailability";
import { collectAvailableCourtIds } from "@/lib/platform/availabilityResults";
import { createPublicServerSupabaseClient } from "@/lib/data/supabase/server";
import type { PlatformCatalogItem } from "@/lib/data/repositories/platformRepository";

export async function filterAvailableCatalog(catalog: PlatformCatalogItem[], date: string, time: string) {
  const client = createPublicServerSupabaseClient();
  const slugs = [...new Set(catalog.map((item) => item.businessSlug))];
  const results = await Promise.allSettled(slugs.map(async (slug) => {
    const [availability, context] = await Promise.all([
      client.rpc("get_public_availability", { p_business_slug: slug, p_from: date, p_to: date }),
      client.rpc("get_public_booking_context", { p_business_slug: slug }),
    ]);
    const increment = context.data?.[0]?.booking_increment_minutes;
    if (availability.error || context.error || !increment || !Number.isInteger(increment) || increment < 15 || increment > 60 || 60 % increment !== 0) throw new Error("availability_unavailable");
    return (availability.data ?? []).filter((row) => isSearchSlotAvailable(row, date, time, increment)).map((row) => row.court_id);
  }));
  const { available, failedCount } = collectAvailableCourtIds(results);
  return { catalog: catalog.filter((item) => available.has(item.courtId)), failedCount };
}
