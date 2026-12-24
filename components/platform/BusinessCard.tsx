import Link from "next/link";
import Image from "next/image";
import { Badge } from "@/components/ui/Badge";
import { formatMoney } from "@/lib/booking";
import { complexRoute } from "@/lib/platform/routes";
import type { PlatformBusinessCard } from "@/lib/data/repositories/platformRepository";
import { Icon } from "@/components/ui/Icon";

type Props = {
  business: PlatformBusinessCard;
  premium?: boolean;
  lightingRequired?: boolean;
};

// Activos de marca aprobados para complejos ya publicados. Sirven de respaldo
// mientras el catálogo de Supabase aún no tenga cargada la galería del negocio.
function resolvedVisuals(business: PlatformBusinessCard) {
  if (business.slug === "polideportivo-san-sebastian") {
    return {
      logoUrl: business.logoUrl ?? "/images/san-sebastian-logo.webp",
      coverImageUrl: business.coverImageUrl ?? "/images/san-sebastian-voley-real.webp",
      coverAltText: business.coverAltText ?? "Cancha techada del Polideportivo San Sebastián",
    };
  }
  return {
    logoUrl: business.logoUrl,
    coverImageUrl: business.coverImageUrl,
    coverAltText: business.coverAltText,
  };
}

export function BusinessCard({ business, premium = false, lightingRequired = false }: Props) {
  const visuals = resolvedVisuals(business);
  return (
    <article className={`platform-business-card${premium ? " platform-business-card--premium" : ""}`}>
      <div data-business-slug={business.slug}
        className={visuals.coverImageUrl ? "platform-business-card__visual platform-business-card__visual--image" : "platform-business-card__visual"}
        aria-hidden={visuals.coverImageUrl ? undefined : true}
      >
        {visuals.coverImageUrl ? (
          <Image
            className="platform-business-card__cover"
            src={visuals.coverImageUrl}
            alt={visuals.coverAltText ?? `Instalaciones de ${business.name}`}
            fill
            sizes="(max-width: 680px) calc(100vw - 24px), (max-width: 1000px) 50vw, 380px"
          />
        ) : null}
        <span className={visuals.logoUrl ? "platform-business-card__logo-mark platform-business-card__logo-mark--image" : "platform-business-card__logo-mark"}>
          {visuals.logoUrl ? (
            <Image
              className="platform-business-card__logo"
              src={visuals.logoUrl}
              alt={`Logo de ${business.name}`}
              fill
              sizes="48px"
            />
          ) : business.name.slice(0, 1).toUpperCase()}
        </span>
        <div className="platform-business-card__court-lines"><i /><b /></div>
      </div>
      <div className="platform-business-card__body">
        <div className="platform-business-card__top">
          <div className="platform-business-card__sports">
            {(business.sports.length ? business.sports : ["Deportes"]).slice(0, 3).map((sport) => <Badge key={sport} tone="info">{sport}</Badge>)}
            {business.sports.length > 3 ? <Badge tone="neutral">+{business.sports.length - 3}</Badge> : null}
            {lightingRequired ? <span className="platform-lighting-badge"><Icon name="lighting" size={13} /> Consulta iluminación</span> : null}
          </div>
          <span><Icon name="location" size={14} /> {business.city ?? "Ciudad por confirmar"}{business.country ? `, ${business.country}` : ""}</span>
        </div>
        <div className="platform-business-card__copy">
          {premium ? <h3>{business.name}</h3> : <h2>{business.name}</h2>}
          <p>{business.venues} {business.venues === 1 ? "sede" : "sedes"} · {business.courts} {business.courts === 1 ? "cancha física" : "canchas físicas"}{business.multiuseCourts ? ` · ${business.multiuseCourts === business.courts ? (business.courts === 1 ? "Multiuso" : "Todas multiuso") : `${business.multiuseCourts} multiuso`}` : ""}</p>
        </div>
        <div className="platform-business-card__meta">
          <span><Icon name="clock" size={15} /> {premium ? "Consulta por hora" : "Reserva por hora"}</span>
          <span>{business.priceFrom === null ? "Precio por consultar" : `Desde ${formatMoney(business.priceFrom, business.currency)}/h`}</span>
        </div>
        <div className="platform-business-card__features">
          {business.slug === "polideportivo-san-sebastian" ? <><span>Techado</span><span>Iluminación</span><span>08:00–23:00 · Lun–dom</span></> : null}
          {business.city ? <span>{business.city}</span> : null}
          {business.multiuseCourts ? <span>Multiuso</span> : null}
        </div>
        {business.reviewCount > 0 && business.ratingAverage !== null ? <div className="platform-business-card__reputation">
            <span aria-label={`${business.ratingAverage.toFixed(1)} de 5, ${business.reviewCount} reseñas verificadas`}><b aria-hidden="true">★</b> {business.ratingAverage.toFixed(1)} · {business.reviewCount} {business.reviewCount === 1 ? "reseña" : "reseñas"}</span>
        </div> : null}
        <div className="platform-business-card__bottom">
          <span>Explora sedes y disponibilidad</span>
          <Link className="button button--primary" href={complexRoute(business.slug)}>Ver complejo <b aria-hidden="true">→</b></Link>
        </div>
      </div>
    </article>
  );
}
