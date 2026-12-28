"use client";

import { useEffect, useMemo, useState } from "react";
import { addDays, businessTodayDateKey, startOfWeekMonday, type AvailabilityWeekSnapshot } from "@/lib/availability";
import { createPublicAvailabilityRepository } from "@/lib/data/availabilityService";
import { subscribeToPublicAvailabilityChanges } from "@/lib/data/availabilityRealtime";
import { ErrorState, LoadingState } from "@/components/ui/States";
import { ValeibolBookingBoard } from "./ValeibolBookingBoard";

type Props = {
  businessSlug: string;
  businessName: string;
  businessTimezone: string;
  initialCourtId: string | null;
  courtSports: Record<string, { slug: string; name: string }[]>;
  contactPhoneE164: string | null;
};

export function ValeibolAvailability({ businessSlug, businessName, businessTimezone, initialCourtId, courtSports, contactPhoneE164 }: Props) {
  const repository = useMemo(() => createPublicAvailabilityRepository(), []);
  const [today, setToday] = useState("");
  const [week, setWeek] = useState("");
  const [date, setDate] = useState<string | null>(null);
  const [courtId, setCourtId] = useState<string | null>(initialCourtId);
  const [sport, setSport] = useState("");
  const [snapshot, setSnapshot] = useState<AvailabilityWeekSnapshot | null>(null);
  const [loadedWeek, setLoadedWeek] = useState("");
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const current = businessTodayDateKey(new Date(), businessTimezone);
    setToday(current); setWeek(current); setDate(current);
  }, [businessTimezone]);

  useEffect(() => {
    const sports = courtSports[courtId ?? ""] ?? [];
    setSport((current) => sports.some((item) => item.slug === current) ? current : sports[0]?.slug ?? "");
  }, [courtId, courtSports]);

  useEffect(() => {
    if (!week || !today) return;
    let cancelled = false;
    repository.getWeek({ businessSlug, referenceDateKey: week, todayDateKey: today })
      .then((result) => {
        if (cancelled) return;
        setSnapshot(result); setLoadedWeek(week); setFailed(false);
        setCourtId((current) => result.courts.some((court) => court.courtId === current) ? current : result.courts[0]?.courtId ?? null);
      })
      .catch(() => { if (!cancelled) { setSnapshot(null); setFailed(true); } });
    return () => { cancelled = true; };
  }, [repository, businessSlug, today, week, revision]);

  useEffect(() => {
    if (snapshot?.source !== "supabase") return;
    const refresh = () => { if (document.visibilityState === "visible") setRevision((value) => value + 1); };
    const unsubscribe = subscribeToPublicAvailabilityChanges(snapshot.businessId, refresh);
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { unsubscribe(); window.clearInterval(timer); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, [snapshot?.businessId, snapshot?.source]);

  if (failed) return <ErrorState title="No pudimos cargar la disponibilidad" />;
  if (!snapshot || !today || !week || loadedWeek !== week) return <LoadingState label="Cargando disponibilidad…" />;
  if (!snapshot.courts.length) return <p role="status">Aún no hay horarios publicados para esta cancha.</p>;
  return <div className="tenant-reservation valeibol-calendar" data-business-slug={businessSlug}>
    {snapshot.isProvisional ? <p role="status">Algunos horarios son referenciales y deben confirmarse directamente con el complejo por WhatsApp.</p> : null}
    <ValeibolBookingBoard businessName={businessName} businessTimezone={businessTimezone} snapshot={snapshot}
      showcaseCourts={[]} activeCourtId={courtId} onCourtChange={setCourtId}
      courtSports={courtSports} selectedSportSlug={sport} onSportChange={setSport} contactPhoneE164={contactPhoneE164}
      selectedDate={date} onDateChange={setDate} today={today} weekReference={week}
      onWeekChange={(step) => { const next = addDays(startOfWeekMonday(week), step); if (next >= startOfWeekMonday(today)) { setWeek(next); setDate(next); } }}
      onToday={() => { setWeek(today); setDate(today); }} />
  </div>;
}
