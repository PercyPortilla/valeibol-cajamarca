"use server";

import { getAdminContext } from "@/lib/auth/server";
import { isLocalDevAdminUserId } from "@/lib/auth/localDev";
import { addDays, businessTodayDateKey } from "@/lib/availability";
import { storyDayAvailability, type StoryPublicDay } from "@/lib/admin/storyAvailability";
import { createAdminOperationsRepository } from "@/lib/data/adminOperationsService";
import { createPhase7Repository } from "@/lib/data/phase7Service";
import { createSiteContentRepository } from "@/lib/data/siteContentService";
import { getAdminBusinessStructure } from "@/lib/data/inventoryService";
import { normalizePeruWhatsApp } from "@/lib/booking";
import { businessConfig } from "@/config/business";
import { createServerSupabaseClient } from "@/lib/data/supabase/server";
import { parsePublicBusyIntervals } from "@/lib/data/parsePublicBusyIntervals";

function validDate(date: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(`${date}T12:00:00Z`)) && new Date(`${date}T12:00:00Z`).toISOString().slice(0, 10) === date;
}

export async function getStoryData(from: string, to: string) {
  const context = await getAdminContext();
  const today = businessTodayDateKey(new Date(), context.timezone);
  if (!validDate(from) || !validDate(to) || from < today || to < from || to > addDays(from, 6) || to > addDays(today, 90)) throw new Error("Selecciona hasta siete días dentro de los próximos 90 días.");
  const local = isLocalDevAdminUserId(context.userId);
  const [snapshot, rules, content, structure] = await Promise.all([
    createAdminOperationsRepository({ local }).getSchedule(from, to, context.timezone),
    createPhase7Repository({ local }).listPricingRules(),
    createSiteContentRepository({ local }).getAdminContent(),
    local ? Promise.resolve(null) : getAdminBusinessStructure(),
  ]);
  if (structure && structure.businessId !== context.businessId) throw new Error("No se pudo verificar el complejo de la sesión.");
  if (snapshot.courts.some(c => c.days.some(d => d.businessId !== context.businessId))) throw new Error("No se pudo verificar la agenda del complejo.");
  // La consulta pública es una segunda comprobación conservadora frente a cambios
  // de estado que la representación administrativa no reconozca.
  const publicDays = new Map<string, StoryPublicDay>();
  if (!local) {
    if (!structure) throw new Error("No se encontró el complejo.");
    const client = await createServerSupabaseClient();
    const result = await client.rpc("get_public_availability", { p_business_slug: structure.slug, p_from: from, p_to: to });
    if (result.error || !result.data) throw new Error("No se pudo verificar la disponibilidad pública.");
    for (const row of result.data) {
      if (row.business_id !== context.businessId) throw new Error("La disponibilidad pertenece a otro complejo.");
      const key = `${row.court_id}:${row.calendar_date}`;
      if (publicDays.has(key)) throw new Error("La disponibilidad contiene datos duplicados.");
      publicDays.set(key, { isOpen: row.is_open, opensAt: row.opens_at?.slice(0, 5) ?? null, closesAt: row.closes_at?.slice(0, 5) ?? null, confirmed: row.schedule_status === "confirmed", busy: parsePublicBusyIntervals(row.busy_intervals) });
    }
  }
  const venues = structure ? structure.venues.filter(v => v.isActive).map(v => ({ id: v.venueId, name: v.name, courtIds: v.courts.filter(c => c.isActive).map(c => c.courtId) })) : [{ id: "local", name: "Sede de prueba", courtIds: snapshot.courts.map(c => c.courtId) }];
  const courts = snapshot.courts.map(court => ({
    id: court.courtId, name: court.courtName,
    days: court.days.map(day => {
      const availability = storyDayAvailability(day, context.timezone, publicDays.get(`${court.courtId}:${day.date}`), local);
      return {
      date: day.date, ...availability,
      prices: rules.filter(r => r.courtId === court.courtId && r.isActive && r.configurationStatus === "confirmed" && r.effectiveFrom <= day.date && (!r.effectiveUntil || r.effectiveUntil >= day.date)).map(r => ({ lighting: r.lighting, amount: r.hourlyRate, currency: r.currency })),
    }; }),
  }));
  const slug = structure?.slug ?? businessConfig.slug;
  const fallbackLogo = slug === "polideportivo-san-sebastian" ? "/images/san-sebastian-logo.webp" : "";
  const fallbackPhoto = slug === "polideportivo-san-sebastian" ? "/images/san-sebastian-voley-real.webp" : slug === "valeibol-cajamarca" ? "/images/valeibol-court-wide.webp" : "";
  return { businessId: context.businessId, businessName: context.businessName, timezone: context.timezone, today,
    slug, phone: normalizePeruWhatsApp(structure?.phone ?? (local ? businessConfig.phone : "")),
    logo: content.logoUrl || fallbackLogo, photo: content.gallery.find(item => item.isVisible && item.imageUrl)?.imageUrl || fallbackPhoto,
    accent: slug === "polideportivo-san-sebastian" ? "#c4ee77" : content.theme.blue,
    venues, courts, generatedAt: new Date().toISOString(), local };
}
