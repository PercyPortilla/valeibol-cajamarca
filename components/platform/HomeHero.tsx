"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Icon } from "@/components/ui/Icon";
import { PlatformAssetIcon, sportAssetIconName } from "@/components/platform/PlatformAssetIcon";
import type { PublicSport } from "@/lib/data/repositories/platformRepository";
import type { PlatformCatalogItem } from "@/lib/data/repositories/platformRepository";
import { getHomeSportTheme, isNightSlot } from "@/lib/platform/homeHeroTheme";
import { platformConfig } from "@/config/platform";
import { isCajamarcaLightingTime } from "@/lib/platform/cajamarcaLighting";

// El mapa trae motores de cartografía grandes. Separarlo del primer paquete
// permite que la búsqueda y los botones estén listos antes que el mapa.
const CajamarcaMap = dynamic(
  () => import("@/components/platform/CajamarcaMap").then((module) => module.CajamarcaMap),
  {
    ssr: false,
    loading: () => <div className="caxas-home-map caxas-home-map--loading" aria-label="Cargando mapa de complejos"><span>Preparando mapa de Cajamarca…</span></div>,
  },
);

type Props = {
  sports: PublicSport[];
  catalog: PlatformCatalogItem[];
  stats: { businesses: number; venues: number; courts: number };
  sportCourtCounts: Record<string, number>;
  sportSlug: string;
  onSportChange: (sportSlug: string) => void;
};

export function HomeHero({ sports, catalog, stats, sportSlug, onSportChange }: Props) {
  const [selectedDate, setSelectedDate] = useState("");
  const [minDate, setMinDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("17:00");
  const [sceneNight, setSceneNight] = useState(false);
  const theme = useMemo(() => getHomeSportTheme(sportSlug), [sportSlug]);
  const reservationNeedsLighting = isNightSlot(selectedTime);
  const heroStyle = {
    "--home-sport-accent": theme.accent,
    "--home-sport-accent-soft": theme.accentSoft,
  } as CSSProperties;

  useEffect(() => {
    const syncCajamarcaLighting = () => setSceneNight(isCajamarcaLightingTime(new Date()));
    syncCajamarcaLighting();
    setMinDate(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()));
    const intervalId = window.setInterval(syncCajamarcaLighting, 15_000);
    const syncWhenVisible = () => {
      if (document.visibilityState === "visible") syncCajamarcaLighting();
    };
    document.addEventListener("visibilitychange", syncWhenVisible);
    window.addEventListener("focus", syncCajamarcaLighting);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", syncWhenVisible);
      window.removeEventListener("focus", syncCajamarcaLighting);
    };
  }, []);

  return (
    <section
      id="platform-home-hero"
      className={`platform-home-hero platform-home-hero--premium platform-home-hero--editorial${sceneNight ? " is-night" : " is-day"}`}
      data-scene-lighting={sceneNight ? "on" : "off"}
      style={heroStyle}
    >
      <div className="shell platform-home-hero__grid">
        <div className="platform-home-hero__copy">
          <span className="platform-live-label"><PlatformAssetIcon name="map" size={16} /> {platformConfig.regionLabel}</span>
          <h1>Encuentra dónde jugar <span>en Cajamarca</span></h1>
          <p>Explora los espacios deportivos de la ciudad, conoce sus precios y coordina tu próximo partido directamente por WhatsApp.</p>
          <strong className="platform-home-hero__tagline">Todo el deporte de Cajamarca, en una sola plataforma.</strong>
          <a className="platform-home-hero__discover" href="#deportes">Descubre los deportes <span aria-hidden="true">↓</span></a>
        </div>
        <CajamarcaMap catalog={catalog} sportSlug={sportSlug} />
        <div className="platform-home-hero__finder" id="buscar-canchas">
          <div className="platform-home-hero__finder-heading">
            <div><strong>Encuentra tu cancha</strong></div>
            <small>Fecha y hora orientativas</small>
          </div>
          <form className="platform-home-search" action="/buscar" method="get">
            <label>
              <span><Icon name={theme.icon} size={14} /> Deporte</span>
              <select name="deporte" value={sportSlug} onChange={(event) => onSportChange(event.target.value)}>
                <option value="">Multi-deporte</option>
                {sports.map((sport) => <option key={sport.id} value={sport.slug}>{sport.name}</option>)}
              </select>
            </label>

            <div className="platform-home-search__coverage" aria-label={`Cobertura actual: ${platformConfig.regionLabel}`}>
              <strong><PlatformAssetIcon name="map" size={15} /> {platformConfig.regionLabel}</strong>
              <small>Cobertura actual</small>
              <input type="hidden" name="ciudad" value={platformConfig.city} />
            </div>

            <label>
              <span><Icon name="calendar" size={14} /> Fecha</span>
              <input name="fecha" type="date" min={minDate || undefined} value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
            </label>

            <label>
              <span><PlatformAssetIcon name="clock" size={14} /> Hora</span>
              <input name="hora" type="time" value={selectedTime} onChange={(event) => setSelectedTime(event.target.value)} />
            </label>

            <div className="platform-home-search__action">
              <button className="platform-home-search__submit" type="submit">
                <PlatformAssetIcon name="search" size={17} /> Explorar canchas <span aria-hidden="true">→</span>
              </button>
            </div>
          </form>

          <div className={`platform-night-indicator${reservationNeedsLighting ? " is-active" : ""}`} aria-live="polite">
            <Icon name="lighting" size={16} />
            {reservationNeedsLighting ? "Horario nocturno: consulta la iluminación de la cancha." : "Los horarios se confirman directamente con cada negocio."}
          </div>
        </div>
      </div>

      <div className="shell platform-home-hero__footer">
        <div className="platform-home-hero__sports" aria-label="Enfocar complejo por deporte">
          {sports.map((sport) => {
            const sportTheme = getHomeSportTheme(sport.slug);
            const active = Object.is(sportSlug, sport.slug);
            return (
              <button
                className={`platform-home-hero__sport${active ? " is-active" : ""}`}
                key={sport.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSportChange(sport.slug)}
              >
                <PlatformAssetIcon name={sportAssetIconName(sport.slug)} size={18} />
                <span>{sport.name}</span>
              </button>
            );
          })}
        </div>

        {stats.businesses > 0 && <div className="platform-market-stats" aria-label="Inventario disponible">
          <div><strong>{stats.businesses}</strong><span>{stats.businesses === 1 ? "complejo" : "complejos"}</span></div>
          <div><strong>{stats.venues}</strong><span>{stats.venues === 1 ? "sede" : "sedes"}</span></div>
          <div><strong>{stats.courts}</strong><span>{stats.courts === 1 ? "cancha" : "canchas"}</span></div>
        </div>}
      </div>
    </section>
  );
}

