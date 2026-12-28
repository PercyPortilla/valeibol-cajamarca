import Link from "next/link";
import { notFound } from "next/navigation";
import { AvailabilityCalendar } from "@/components/availability/AvailabilityCalendar";
import { ValeibolAvailability } from "@/components/availability/ValeibolAvailability";
import { PlatformFooter } from "@/components/platform/PlatformFooter";
import { PlatformHeader } from "@/components/platform/PlatformHeader";
import { BusinessSiteHeader } from "@/components/platform/BusinessSiteHeader";
import { BusinessSiteFooter } from "@/components/platform/BusinessSiteFooter";
import { getPublicPlatformCatalogResult } from "@/lib/data/platformService";
import { PublicCatalogUnavailable } from "@/components/platform/PublicCatalogUnavailable";
import { getPublicBusinessContact } from "@/lib/data/publicBusinessContactService";
import { getPublicBusinessShowcase } from "@/lib/data/publicBusinessShowcase";
import { getPublicSiteContent } from "@/lib/data/publicSiteContentService";
import { themeCssVariables } from "@/lib/siteContent";
import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { courtIsMultiuse, courtSportLabel } from "@/lib/platform/courtLabels";

const SAN_SEBASTIAN_LOGO_URL = "/images/san-sebastian-logo.webp";

export const metadata: Metadata = {
  title: "Consultar horarios por WhatsApp",
  robots: { index: false, follow: true },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export default async function ReservationPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const businessSlug = first(params.negocio).trim();
  const requestedCourtId = first(params.cancha).trim();
  const requestedSportSlug = first(params.deporte).trim();

  if (!businessSlug) {
    return (
      <div className="platform-page platform-public-premium platform-public-premium--reservation">
        <PlatformHeader premium />
        <main className="platform-section" id="platform-main" tabIndex={-1}>
          <div className="shell platform-reservation-empty">
            <span className="eyebrow">RESERVAS</span>
            <h1>Primero elige un complejo y una cancha</h1>
            <p>La disponibilidad y las tarifas pertenecen a cada negocio. Busca una cancha para continuar.</p>
            <Link className="button button--primary" href="/buscar">Buscar canchas</Link>
          </div>
        </main>
        <PlatformFooter />
      </div>
    );
  }

  const catalogResult = await getPublicPlatformCatalogResult({ businessSlug });
  if (catalogResult.failed) {
    const retryQuery = new URLSearchParams({ negocio: businessSlug });
    if (requestedCourtId) retryQuery.set("cancha", requestedCourtId);
    if (requestedSportSlug) retryQuery.set("deporte", requestedSportSlug);
    return <PublicCatalogUnavailable kind="calendar" retryHref={`/reservar?${retryQuery.toString()}`} />;
  }
  const { catalog } = catalogResult;
  if (catalog.length === 0) notFound();
  const isSanSebastian = businessSlug === "polideportivo-san-sebastian";
  const isValeibol = businessSlug === "valeibol-cajamarca";
  const showcase = isSanSebastian ? await getPublicBusinessShowcase(businessSlug) : [];
  const requestedShowcase = showcase.find((court) => court.courtId === requestedCourtId);

  const selectedCourt = requestedCourtId
    ? catalog.find((item) => item.courtId === requestedCourtId) ?? (requestedShowcase ? catalog[0] : undefined)
    : catalog.find((item) => item.sportSlug === requestedSportSlug) ?? catalog[0];
  if (!selectedCourt) notFound();
  const selectedCourtId = requestedShowcase?.courtId ?? selectedCourt.courtId;
  const selectedCourtName = requestedShowcase?.courtName ?? selectedCourt.courtName;

  const courtSports: Record<string, { slug: string; name: string }[]> = {};
  for (const item of catalog) {
    const choices = courtSports[item.courtId] ?? [];
    if (!choices.some((sport) => sport.slug === item.sportSlug)) {
      choices.push({ slug: item.sportSlug, name: item.sportName });
    }
    courtSports[item.courtId] = choices;
  }
  for (const court of showcase) courtSports[court.courtId] = court.sports;
  const selectedSport = courtSports[selectedCourtId]?.find((sport) => sport.slug === requestedSportSlug)
    ?? courtSports[selectedCourtId]?.[0];
  const selectedCourtSports = courtSports[selectedCourtId] ?? [];
  const physicalCourtCount = Object.keys(courtSports).length;
  const allCourtsMultiuse = physicalCourtCount > 0 && Object.values(courtSports).every(courtIsMultiuse);
  const sportNames = [...new Set([...catalog.map((item) => item.sportName), ...showcase.flatMap((court) => court.sports.map((sport) => sport.name))])];
  const [publicContact, siteContent] = await Promise.all([
    getPublicBusinessContact(selectedCourt.businessSlug),
    getPublicSiteContent(selectedCourt.businessSlug),
  ]);
  const consultationChannel = publicContact.phoneE164 ? "por WhatsApp" : "directamente con el negocio";
  const siteLogoUrl = isSanSebastian ? SAN_SEBASTIAN_LOGO_URL : selectedCourt.logoUrl;

  return (
    <div className="platform-page site-theme platform-public-premium platform-public-premium--reservation tenant-reservation"
      style={themeCssVariables(siteContent.theme) as CSSProperties} data-business-slug={selectedCourt.businessSlug}>
      <BusinessSiteHeader businessName={selectedCourt.businessName} businessSlug={selectedCourt.businessSlug}
        logoUrl={siteLogoUrl} sports={sportNames} reservation contactPhone={publicContact.phoneE164}
        primaryLabel="Volver al complejo" />
      <main id="platform-main" tabIndex={-1}>
        <section className="platform-reservation-hero">
          <div className="shell platform-reservation-hero__grid">
            <div className="platform-reservation-hero__copy">
              <nav aria-label="Volver al complejo" className="platform-reservation-back">
                <Link href={`/complejo/${encodeURIComponent(selectedCourt.businessSlug)}`}>← Volver al complejo</Link>
              </nav>
              <span className="eyebrow">CONSULTA POR WHATSAPP</span>
              <h1>{isSanSebastian ? "Elige tu campo y horario." : "Encuentra el momento para jugar."}</h1>
              <p className="platform-reservation-hero__lead">{selectedCourt.businessName}</p>
              <p>{isSanSebastian ? `${physicalCourtCount} ${physicalCourtCount === 1 ? "campo físico" : "campos físicos"}${allCourtsMultiuse ? " multiuso" : ""} · ${sportNames.join(" / ")} · Una agenda por campo` : `${selectedCourt.venueName} · ${selectedCourtName} · ${courtSportLabel(selectedCourtSports)}${courtIsMultiuse(selectedCourtSports) ? " · Agenda compartida" : ""}`}</p>
              <p>{isSanSebastian ? `Selecciona tu deporte, cuántas horas quieres jugar y un horario disponible. El negocio confirma la consulta ${consultationChannel}.` : "Consulta los bloques horarios y coordina directamente con el negocio. No necesitas crear una cuenta."}</p>
            </div>
            <aside className="platform-reservation-process" aria-label="Cómo consultar tu horario">
              <span>ASÍ FUNCIONA</span>
              <ol>
                <li><b>01</b><div><strong>Explora</strong><small>Elige la fecha y la cancha.</small></div></li>
                <li><b>02</b><div><strong>Consulta</strong><small>Selecciona un bloque con opción de contacto.</small></div></li>
                <li><b>03</b><div><strong>Confirma</strong><small>El negocio confirma horario y tarifa por WhatsApp.</small></div></li>
              </ol>
            </aside>
          </div>
        </section>
        <section className="platform-reservation-section">
          <div className="shell">
            <div className="platform-reservation-section__heading">
              <span className="eyebrow">AGENDA DEL COMPLEJO</span>
              <h2>Consulta tu horario</h2>
              <p>La disponibilidad puede cambiar. Abrir WhatsApp inicia una conversación, no crea una reserva automáticamente.</p>
            </div>
            {isValeibol ? <ValeibolAvailability
              businessSlug={selectedCourt.businessSlug}
              businessName={selectedCourt.businessName}
              businessTimezone={selectedCourt.businessTimezone}
              initialCourtId={selectedCourtId}
              courtSports={courtSports}
              contactPhoneE164={publicContact.phoneE164}
            /> : <AvailabilityCalendar
              businessSlug={selectedCourt.businessSlug}
              businessName={selectedCourt.businessName}
              businessTimezone={selectedCourt.businessTimezone}
              initialCourtId={selectedCourtId}
              courtSports={courtSports}
              initialSportSlug={selectedSport?.slug ?? selectedCourt.sportSlug}
              contactPhoneE164={publicContact.phoneE164}
              mode={isSanSebastian ? "san-sebastian" : "default"}
              showcaseCourts={showcase.map((court) => ({ courtId: court.courtId, courtName: court.courtName, bookable: court.bookable }))}
            />}
          </div>
        </section>
      </main>
      <BusinessSiteFooter businessName={selectedCourt.businessName} businessSlug={selectedCourt.businessSlug}
        logoUrl={siteLogoUrl} sports={sportNames} />
    </div>
  );
}
