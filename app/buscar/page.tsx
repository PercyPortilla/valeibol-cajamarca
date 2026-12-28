import { PlatformFooter } from "@/components/platform/PlatformFooter";
import { PlatformHeader } from "@/components/platform/PlatformHeader";
import { PlatformResults } from "@/components/platform/PlatformResults";
import { PlatformSearchForm } from "@/components/platform/PlatformSearchForm";
import { filterAvailableCatalog } from "@/lib/data/searchAvailability";
import { getPublicPlatformCatalogResult, getPublicSportBySlug } from "@/lib/data/platformService";
import { groupCatalogByBusiness } from "@/lib/data/repositories/platformRepository";
import Link from "next/link";
import type { Metadata } from "next";
import { StructuredData } from "@/components/platform/StructuredData";
import { buildBreadcrumbJsonLd } from "@/lib/platform/seo";
import { platformConfig } from "@/config/platform";
import { normalizeSearchDate, normalizeSearchTime } from "@/lib/platform/searchFilters";
import { getHomeSportTheme, isNightSlot } from "@/lib/platform/homeHeroTheme";
import type { CSSProperties } from "react";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const params = await searchParams;
  const sport = first(params.deporte).trim();
  const date = normalizeSearchDate(first(params.fecha));
  const time = normalizeSearchTime(first(params.hora));
  const city = platformConfig.city;
  const hasFilters = Boolean(sport || date || time);
  const sportName = sport ? (await getPublicSportBySlug(sport))?.name ?? sport : "";
  const title = sportName ? `${sportName} en ${city} | Buscar canchas` : `Buscar canchas en ${city}`;

  return {
    title,
    description: sportName
      ? `Explora complejos deportivos de ${sportName} en ${city} y compara sus canchas compatibles.`
      : `Explora complejos deportivos de ${platformConfig.city} por deporte.`,
    robots: hasFilters ? { index: false, follow: true } : { index: true, follow: true },
    ...(hasFilters ? {} : { alternates: { canonical: "/buscar" } }),
  };
}

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const sport = first(params.deporte).trim();
  const date = normalizeSearchDate(first(params.fecha));
  const time = normalizeSearchTime(first(params.hora));
  const city = platformConfig.city;
  const sportName = sport ? (await getPublicSportBySlug(sport))?.name ?? sport : "";
  const catalogResult = await getPublicPlatformCatalogResult({ sportSlug: sport || null, city: city || null });
  let catalog = catalogResult.catalog;
  let availabilityFailed = false;
  let unavailableBusinesses = 0;
  const incompleteTime = Boolean(date) !== Boolean(time);
  if (date && time && !catalogResult.failed) {
    try {
      const availability = await filterAvailableCatalog(catalog, date, time);
      catalog = availability.catalog;
      unavailableBusinesses = availability.failedCount;
    } catch {
      catalog = [];
      availabilityFailed = true;
    }
  }
  const fullCatalog = sport && !catalogResult.failed ? await getPublicPlatformCatalogResult({ city }) : catalogResult;
  const businesses = groupCatalogByBusiness(catalog, fullCatalog.failed ? catalog : fullCatalog.catalog);
  const hasFilters = Boolean(sport || date || time);
  const lightingRequired = Boolean(time && isNightSlot(time));
  const theme = getHomeSportTheme(sport);
  const pageStyle = {
    "--home-sport-accent": theme.accent,
    "--home-sport-accent-soft": theme.accentSoft,
  } as CSSProperties;

  return (
    <div className="platform-page platform-search-page" style={pageStyle}>
      {!hasFilters ? <StructuredData data={buildBreadcrumbJsonLd([{ name: "Inicio", pathname: "/" }, { name: "Buscar canchas", pathname: "/buscar" }])} /> : null}
      <PlatformHeader premium />
      <main id="platform-main" tabIndex={-1}>
        <section className="platform-search-page__hero">
          <div className="shell platform-search-page__hero-grid platform-search-modern">
            <div className="platform-search-page__copy">
              <nav className="platform-breadcrumbs" aria-label="Migas de pan"><ol><li><Link href="/">Inicio</Link></li><li aria-hidden="true">/</li><li aria-current="page">Buscar canchas</li></ol></nav>
              <span className="platform-search-page__eyebrow"><i aria-hidden="true" /> CAJAMARCA · COBERTURA ACTUAL</span>
              <h1>{sportName ? `${sportName} en Cajamarca` : "Explora dónde jugar"}</h1>
              <p>Encuentra complejos deportivos y revisa sus canchas en Cajamarca.</p>
            </div>
            <div className="platform-search-page__form">
              <PlatformSearchForm sport={sport} city={city} date={date} time={time} />
            </div>
          </div>
        </section>
        <section className="platform-section platform-search-page__results">
          <div className="shell">
            <div className="platform-search-summary platform-search-page__summary">
              <div><span className="eyebrow">RESULTADOS</span><h2>{catalogResult.failed || availabilityFailed ? "Consulta temporalmente no disponible" : `${businesses.length} ${businesses.length === 1 ? "complejo encontrado" : "complejos encontrados"}`}</h2></div>
              <div className="platform-active-filters" aria-label="Filtros activos">
                {sport ? <span>Deporte: <strong>{sportName}</strong></span> : null}
                <span>Ciudad: <strong>{city}</strong></span>
                {date ? <span>Fecha de consulta: <strong>{date}</strong></span> : null}
                {time ? <span>Hora de consulta: <strong>{time}</strong></span> : null}
                {sport ? <Link href="/buscar">Limpiar deporte</Link> : null}
              </div>
            </div>
            {incompleteTime ? <p className="platform-search-page__timing-note" role="status">Elige una fecha y una hora para consultar la disponibilidad.</p> : date && time && !availabilityFailed ? <p className="platform-search-page__timing-note" role="status">Disponibilidad consultada para una hora. Puede cambiar antes de confirmar tu reserva.</p> : null}
            {unavailableBusinesses ? <p className="platform-search-page__timing-note" role="status">No pudimos consultar la disponibilidad de {unavailableBusinesses === 1 ? "un complejo" : `${unavailableBusinesses} complejos`}; no aparecen en estos resultados. Inténtalo de nuevo.</p> : null}
            <PlatformResults businesses={businesses} premium lightingRequired={lightingRequired} loadFailed={catalogResult.failed || availabilityFailed} filtered={Boolean(sport || (date && time))} availabilityFiltered={Boolean(date && time)} retryHref="/buscar" />
          </div>
        </section>
      </main>
      <PlatformFooter />
    </div>
  );
}
