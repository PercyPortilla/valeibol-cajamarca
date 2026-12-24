"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { HomeHero } from "@/components/platform/HomeHero";
import { PlatformAssetIcon } from "@/components/platform/PlatformAssetIcon";
import { SportEmblem } from "@/components/platform/SportEmblem";
import type { PlatformCatalogItem, PublicSport } from "@/lib/data/repositories/platformRepository";
import { ADMIN_RECOVERY_PENDING_KEY, adminRecoveryLandingDestination } from "@/lib/auth/adminRecoveryLanding";
import { courtIsMultiuse, groupSportsByCourt } from "@/lib/platform/courtLabels";

type Props = {
  sports: PublicSport[];
  catalog: PlatformCatalogItem[];
  stats: { businesses: number; venues: number; courts: number };
  sportCourtCounts: Record<string, number>;
};

export function HomeSportExperience({ sports, catalog, stats, sportCourtCounts }: Props) {
  const [sportSlug, setSportSlug] = useState("");
  const hasMultiuseCourts = Object.values(groupSportsByCourt(catalog)).some(courtIsMultiuse);

  useEffect(() => {
    // Fallback para enlaces de recuperación que GoTrue entrega a SITE_URL (/).
    // Nunca canjeamos el enlace en la portada ni cambiamos una contraseña aquí.
    let pending: string | null = null;
    try { pending = window.localStorage.getItem(ADMIN_RECOVERY_PENDING_KEY); } catch {}
    const destination = adminRecoveryLandingDestination(window.location.search, window.location.hash, pending);
    if (!destination) return;
    try { window.localStorage.removeItem(ADMIN_RECOVERY_PENDING_KEY); } catch {}
    window.location.replace(destination);
  }, []);

  function selectSport(nextSportSlug: string, returnToHero = false) {
    setSportSlug(nextSportSlug);
    if (!returnToHero || typeof window === "undefined") return;

    window.requestAnimationFrame(() => {
      const hero = document.getElementById("platform-home-hero");
      if (!hero) return;
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      hero.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    });
  }

  return (
    <>
      <HomeHero
        sports={sports}
        catalog={catalog}
        stats={stats}
        sportCourtCounts={sportCourtCounts}
        sportSlug={sportSlug}
        onSportChange={selectSport}
      />

      <section className="platform-proof-strip" aria-label="Cómo funciona la plataforma" data-caxas-reveal>
        <div className="shell platform-proof-strip__inner">
          <div><span aria-hidden="true"><PlatformAssetIcon name="search" size={22} /></span><p><strong>Explora</strong><small>Elige el deporte y encuentra tu espacio.</small></p></div>
          <div><span aria-hidden="true"><PlatformAssetIcon name="stadium" size={22} /></span><p><strong>Conoce</strong><small>Descubre canchas, precios y horarios.</small></p></div>
          <div><span aria-hidden="true"><PlatformAssetIcon name="handshake" size={22} /></span><p><strong>Coordina</strong><small>Habla por WhatsApp con el complejo.</small></p></div>
        </div>
      </section>

      <section className="platform-section platform-home-sports" id="deportes" data-caxas-reveal>
        <div className="shell">
          <div className="platform-section__heading">
            <div><h2>¿Qué quieres jugar?</h2><p>Selecciona un deporte para encontrar canchas compatibles.{hasMultiuseCourts ? " Las canchas multiuso aparecen en varios deportes, pero comparten una sola agenda por cancha." : ""}</p></div>
            <Link className="text-link" href="/buscar">Ver todas las canchas →</Link>
          </div>
          <div className="platform-sport-grid">
            {sports.map((sport) => {
              const courtCount = sportCourtCounts[sport.slug] ?? 0;
              const active = sportSlug === sport.slug;
              return (
                <button
                  className={`platform-sport-card platform-sport-card--${sport.slug}${active ? " is-active" : ""}${courtCount === 0 ? " is-unavailable" : ""}`}
                  key={sport.id}
                  type="button"
                  aria-pressed={active}
                  aria-label={`Explorar canchas de ${sport.name}`}
                  onClick={() => selectSport(sport.slug, true)}
                >
                  <span className="platform-sport-card__emblem"><SportEmblem sportSlug={sport.slug} /></span>
                  <div>
                    <strong>{sport.name}</strong>
                    <small>{courtCount > 0 ? `${courtCount} ${courtCount === 1 ? "cancha compatible" : "canchas compatibles"}` : "Próximamente"}</small>
                  </div>
                  {courtCount > 0 ? <b aria-hidden="true">→</b> : null}
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
