import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ValeibolLanding } from "@/components/site/ValeibolLanding";
import { BusinessSiteHeader } from "@/components/platform/BusinessSiteHeader";
import { BusinessSiteFooter } from "@/components/platform/BusinessSiteFooter";
import { Badge } from "@/components/ui/Badge";
import { formatMoney } from "@/lib/booking";
import { getPublicPlatformCatalogResult } from "@/lib/data/platformService";
import { PublicCatalogUnavailable } from "@/components/platform/PublicCatalogUnavailable";
import { buildBusinessDetail } from "@/lib/data/repositories/platformRepository";
import { googleMapsSearchHref } from "@/lib/platform/maps";
import { businessConfig } from "@/config/business";
import { StructuredData } from "@/components/platform/StructuredData";
import { buildBusinessJsonLd } from "@/lib/platform/seo";
import { absoluteSiteUrl } from "@/lib/platform/siteUrl";
import { PublicReviewsSection } from "@/components/platform/PublicReviewsSection";
import { getPublicBusinessReviews } from "@/lib/data/reputationService";
import { getPublicSiteContent } from "@/lib/data/publicSiteContentService";
import { themeCssVariables } from "@/lib/siteContent";
import { Icon } from "@/components/ui/Icon";
import type { CSSProperties } from "react";
import { getPublicBusinessContact } from "@/lib/data/publicBusinessContactService";
import { getPublicBusinessShowcase } from "@/lib/data/publicBusinessShowcase";
import { buildWhatsAppChatHref, buildPublicInquiryMessage } from "@/lib/whatsapp/links";
import { courtIsMultiuse } from "@/lib/platform/courtLabels";
import { SanSebastianCinematic } from "@/components/platform/SanSebastianCinematic";
import { SanSebastianHeader } from "@/components/platform/SanSebastianHeader";

type Params = Promise<{ slug: string }>;

// Enlace compartido por el negocio y coordenadas verificadas en Google Maps.
const SAN_SEBASTIAN_MAP_HREF = "https://maps.app.goo.gl/B9bKSB5uE6N2ZTHF9";
const SAN_SEBASTIAN_MAP_EMBED_HREF = "https://www.google.com/maps?q=-7.164249,-78.5113263&z=18&output=embed";
const SAN_SEBASTIAN_LOGO_URL = "/images/san-sebastian-logo.webp";
const SAN_SEBASTIAN_COURT_IMAGE_URL = "/images/san-sebastian-voley-real.webp";

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const catalogResult = await getPublicPlatformCatalogResult({ businessSlug: slug });
  if (catalogResult.failed) {
    return { title: "Información temporalmente no disponible", robots: { index: false, follow: true } };
  }
  const { catalog } = catalogResult;
  const business = buildBusinessDetail(catalog, slug);
  const canonical = `/complejo/${encodeURIComponent(slug)}`;

  if (!business) return { title: "Complejo deportivo", robots: { index: false, follow: true } };

  const location = business.city ? ` en ${business.city}` : "";
  const description = slug === businessConfig.slug
    ? `Consulta horarios y precios de ${business.name}${location}, y coordina con el complejo por WhatsApp.`
    : `Explora las sedes y canchas de ${business.name}${location}, y consulta sus horarios directamente.`;
  const image = business.coverImageUrl?.startsWith("http")
    ? business.coverImageUrl
    : business.coverImageUrl
      ? absoluteSiteUrl(business.coverImageUrl)
      : null;
  const logo = business.logoUrl?.startsWith("http")
    ? business.logoUrl
    : business.logoUrl
      ? absoluteSiteUrl(business.logoUrl)
      : null;
  const socialImage = image ?? (slug === "polideportivo-san-sebastian" ? absoluteSiteUrl(SAN_SEBASTIAN_COURT_IMAGE_URL) : null) ?? logo;
  const title = slug === businessConfig.slug
    ? `${business.name} | Cancha de vóley${location}`
    : `${business.name} | Complejo deportivo${location}`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title,
      description,
      url: canonical,
      ...(socialImage ? { images: [{ url: socialImage, alt: image || slug === "polideportivo-san-sebastian" ? business.coverAltText ?? `Instalaciones de ${business.name}` : `Logo de ${business.name}` }] } : {}),
    },
    twitter: {
      card: socialImage && (image || slug === "polideportivo-san-sebastian") ? "summary_large_image" : "summary",
      title,
      description,
      ...(socialImage ? { images: [socialImage] } : {}),
    },
  };
}

export default async function ComplexPage({ params }: { params: Params }) {
  const { slug } = await params;
  const catalogResult = await getPublicPlatformCatalogResult({ businessSlug: slug });
  if (catalogResult.failed) {
    return <PublicCatalogUnavailable kind="complex" retryHref={`/complejo/${encodeURIComponent(slug)}`} />;
  }
  const { catalog } = catalogResult;
  const business = buildBusinessDetail(catalog, slug);
  if (!business) notFound();
  if (slug === businessConfig.slug) {
    return (
      <>
        {business ? <StructuredData data={buildBusinessJsonLd(business)} /> : null}
        <ValeibolLanding />
      </>
    );
  }
  const [reviewResult, siteContent, publicContact, showcase] = await Promise.all([
    getPublicBusinessReviews(business.slug),
    getPublicSiteContent(business.slug),
    getPublicBusinessContact(business.slug),
    getPublicBusinessShowcase(business.slug).catch(() => []),
  ]);
  const services = siteContent.theme.showServices === false ? [] : siteContent.services.filter((service) => service.isVisible);
  const galleryItems = siteContent.theme.showGallery === false ? [] : siteContent.gallery.filter((item) => item.isVisible && item.imageUrl);
  const whatsappHref = publicContact.phoneE164 ? buildWhatsAppChatHref(
    publicContact.phoneE164,
    buildPublicInquiryMessage({ businessName: business.name }),
  ) : null;

  const displayVenues = business.venues.map((venue) => {
    const promoted = showcase.filter((court) => court.venueId === venue.id);
    const promotedIds = new Set(promoted.map((court) => court.courtId));
    const others = venue.courts.filter((court) => !promotedIds.has(court.id)).map((court) => ({
      id: court.id, name: court.name, surface: court.surface, priceFrom: court.priceFrom, currency: court.currency,
      sports: court.sports, bookable: court.priceFrom !== null,
    }));
    const highlighted = promoted.map((court) => ({
      id: court.courtId, name: court.courtName, surface: null, priceFrom: court.priceFrom,
      currency: court.currency, sports: court.sports, bookable: court.bookable,
    }));
    return { ...venue, displayCourts: [...highlighted, ...others] };
  });
  const courtCount = displayVenues.reduce((sum, venue) => sum + venue.displayCourts.length, 0);
  const sportNames = [...new Set(displayVenues.flatMap((venue) => venue.displayCourts.flatMap((court) => court.sports.map((sport) => sport.name))))];
  const pricedCourts = displayVenues.flatMap((venue) => venue.displayCourts).filter((court) => court.priceFrom !== null);
  const lowestPrice = pricedCourts.length ? Math.min(...pricedCourts.map((court) => court.priceFrom as number)) : null;
  const currency = pricedCourts[0]?.currency ?? "PEN";
  const isSanSebastian = business.slug === "polideportivo-san-sebastian";
  const serviceGroups = isSanSebastian && services.length > 4
    ? Array.from({ length: 4 }, (_, index) => services.slice(Math.floor(index * services.length / 4), Math.floor((index + 1) * services.length / 4)))
    : services.map((service) => [service]);
  const cinematicCourts = displayVenues.flatMap((venue) => venue.displayCourts.map((court) => ({
    id: court.id,
    name: court.name,
    sports: court.sports,
    bookable: court.bookable,
    priceText: court.priceFrom === null ? null : `Desde ${formatMoney(court.priceFrom, court.currency)} por hora`,
  })));
  const serviceSection = services.length > 0 ? (
    <section className="platform-section platform-section--tenant-content" aria-labelledby="tenant-services-title" key="services" id="servicios">
      <div className="shell">
        <div className="platform-section__heading"><div><h2 id="tenant-services-title">{siteContent.theme.servicesHeading || `Lo que ofrece ${business.name}`}</h2></div></div>
        <div className="platform-service-grid">
          {isSanSebastian ? serviceGroups.map((group) => <article className="platform-service-card" key={group[0].id}>{group.map((service) => <div className="ss-service-item" key={service.id}><span className="platform-service-card__icon" aria-hidden="true"><Icon name={service.icon} size={24} /></span><div><h3>{service.title}</h3><p>{service.description}</p></div></div>)}</article>) : services.map((service) => <article className="platform-service-card" key={service.id}><span className="platform-service-card__icon" aria-hidden="true"><Icon name={service.icon} size={24} /></span><h3>{service.title}</h3><p>{service.description}</p></article>)}
        </div>
      </div>
    </section>
  ) : null;
  const gallerySection = galleryItems.length > 0 ? (
    <section className="platform-section platform-section--tenant-gallery" aria-labelledby="tenant-gallery-title" key="gallery" id="galeria">
      <div className="shell">
        <div className="platform-section__heading"><div><h2 id="tenant-gallery-title">{siteContent.theme.galleryHeading || "Conoce las instalaciones"}</h2></div></div>
        <div className="platform-gallery-grid">
          {galleryItems.map((item) => <figure className="platform-gallery-card" key={item.id}><div className="platform-gallery-card__image" style={{ backgroundImage: `url(${item.imageUrl})` }} role="img" aria-label={item.altText || item.title} /><figcaption><strong>{item.title}</strong>{item.altText ? <small>{item.altText}</small> : null}</figcaption></figure>)}
        </div>
      </div>
    </section>
  ) : null;
  const extraSections = (siteContent.theme.extraSections ?? []).filter((section) => section.isVisible);
  const contentSections = new Map<string, React.ReactNode>([
    ["services", serviceSection],
    ["gallery", gallerySection],
    ...extraSections.map((section): [string, React.ReactNode] => [
      section.id,
      <section className="platform-section platform-custom-section" key={section.id} aria-label={section.title}>
        <div className="shell">
          <div className="platform-custom-section__panel">
            <div className="platform-custom-section__copy">
              
              <h2>{section.title}</h2>
              {section.description ? <p>{section.description}</p> : null}
              {section.buttonLabel && section.buttonUrl ? <a href={section.buttonUrl} target="_blank" rel="noopener noreferrer" className="button button--primary">{section.buttonLabel} ↗</a> : null}
            </div>
            {section.imageUrl ? <div className="platform-custom-section__image" role="img" aria-label={section.title} style={{ backgroundImage: `url("${section.imageUrl.replaceAll('"', '%22')}")` }} /> : null}
          </div>
        </div>
      </section>,
    ]),
  ]);

  return (
    <div className={`platform-page site-theme${isSanSebastian ? " ss-page-root" : ""}`} style={themeCssVariables(siteContent.theme) as CSSProperties}>
      <div className={`platform-public-premium platform-public-premium--complex${isSanSebastian ? " ss-cinema-world" : ""}`}
        data-tenant-brand={siteContent.source === "default" ? "neutral" : "configured"}
        data-tenant-style={siteContent.theme.visualStyle ?? "signature"}
        data-business-slug={business.slug}>
        <StructuredData data={buildBusinessJsonLd(business)} />
        {isSanSebastian ? <SanSebastianHeader businessName={business.name} businessSlug={business.slug} logoUrl={SAN_SEBASTIAN_LOGO_URL} /> : <BusinessSiteHeader businessName={business.name} businessSlug={business.slug} logoUrl={business.logoUrl}
          sports={sportNames} hasServices={services.length > 0} hasGallery={galleryItems.length > 0}
          contactPhone={isSanSebastian ? publicContact.phoneE164 : null} primaryLabel={isSanSebastian ? "Reservar ahora" : undefined}
          sportsLanding={false} />}
        <main id="platform-main" tabIndex={-1}>
        {isSanSebastian ? <SanSebastianCinematic
          businessName={business.name} businessSlug={business.slug}
          city={business.city} coverImageUrl={business.coverImageUrl ?? SAN_SEBASTIAN_COURT_IMAGE_URL}
          coverAltText={business.coverImageUrl ? business.coverAltText ?? `Instalaciones de ${business.name}` : "Partido de vóley en una cancha real de Polideportivo San Sebastián"}
          address={displayVenues[0]?.address ?? null}
          mapHref={SAN_SEBASTIAN_MAP_HREF}
          mapEmbedHref={SAN_SEBASTIAN_MAP_EMBED_HREF}
          contactPhone={publicContact.phoneE164}
          whatsappHref={whatsappHref} courts={cinematicCourts}
        /> : <>
        <section
          className={business.coverImageUrl ? "platform-complex-hero platform-complex-hero--image" : "platform-complex-hero"}
        >
          {business.coverImageUrl ? (
            <Image
              className="platform-complex-hero__image"
              src={business.coverImageUrl}
              alt={business.coverAltText ?? `Instalaciones de ${business.name}`}
              fill
              sizes="100vw"
              preload
            />
          ) : null}
          <div className="shell platform-complex-hero__grid">
            <div className="platform-complex-hero__copy">
              
              <div className="platform-complex-title-row">
                {business.logoUrl ? <span className="platform-complex-logo"><Image src={business.logoUrl} alt={`Logo de ${business.name}`} width={72} height={72} /></span> : null}
                <h1>{siteContent.theme.pageHeadline || business.name}</h1>
              </div>
              <p>{business.city ?? "Ciudad por confirmar"}{business.country ? `, ${business.country}` : ""} · {sportNames.join(" · ") || "Deportes"}</p>
              <p className="platform-complex-hero__intro">{siteContent.theme.pageIntro || "Conoce las canchas y consulta directamente con el complejo antes de coordinar tu partido. No necesitas registrarte para explorar."}</p>
              <div className="platform-complex-hero__chips">
                {sportNames.slice(0, 4).map((sport) => <span key={sport}>{sport}</span>)}
                <span>{lowestPrice === null ? "Precio por consultar" : `Desde ${formatMoney(lowestPrice, currency)}/h`}</span>
                {business.reviewCount > 0 && business.ratingAverage !== null ? <span aria-label={`${business.ratingAverage.toFixed(1)} de 5, ${business.reviewCount} reseñas verificadas`}>★ {business.ratingAverage.toFixed(1)} · {business.reviewCount} {business.reviewCount === 1 ? "reseña" : "reseñas"}</span> : null}
              </div>
              <div className="platform-complex-contact" id="contacto">
                {whatsappHref ? <a className="button platform-whatsapp-contact" href={whatsappHref} target="_blank" rel="noreferrer">Contactar por WhatsApp ↗</a> : <small>Este complejo no publicó un WhatsApp de contacto.</small>}
                <a className="platform-complex-contact__secondary" href="#canchas">Explorar sus canchas <span aria-hidden="true">↓</span></a>
              </div>
            </div>
            <div className="platform-complex-summary">
              <div><strong>{business.venues.length}</strong><span>{business.venues.length === 1 ? "sede" : "sedes"}</span></div>
              <div><strong>{courtCount}</strong><span>{courtCount === 1 ? "campo" : "campos"}</span></div>
            </div>
          </div>
        </section>

        <section className="platform-section platform-complex-venues" id="canchas" aria-labelledby="complex-venues-title">
          <div className="shell">
            <div className="platform-section__heading"><div><h2 id="complex-venues-title">Canchas y horarios</h2><p>Elige el campo y consulta directamente sus horarios.</p></div></div>
            <div className="platform-venue-list">
              {displayVenues.map((venue) => (
                <section className="platform-venue-card" key={venue.id}>
                  <header>
                    <div><h3>{venue.name}</h3><p>{venue.address ?? venue.city ?? "Ubicación por confirmar"}</p></div>
                    <div className="platform-venue-card__actions">
                      {venue.city ? <Badge tone="neutral">{venue.city}</Badge> : null}
                      {googleMapsSearchHref(venue) ? <a href={googleMapsSearchHref(venue) ?? undefined} target="_blank" rel="noreferrer">Cómo llegar ↗</a> : null}
                    </div>
                  </header>
                  <div className="platform-court-grid">
                    {venue.displayCourts.map((court) => (
                      <article className="platform-court-card" key={court.id}>
                        <div className="platform-court-card__head">
                          <span className="business-court-sports">{courtIsMultiuse(court.sports) ? <Badge tone="neutral">Multiuso</Badge> : null}{court.sports.map((sport) => <Badge tone="info" key={sport.slug}>{sport.name}</Badge>)}</span>
                          <span>{court.surface ?? "Superficie por confirmar"}</span>
                        </div>
                        <h4>{court.name}</h4>
                        <p>{!court.bookable ? "Horarios y tarifas por confirmar" : court.priceFrom === null ? "Precio por consultar" : `Desde ${formatMoney(court.priceFrom, court.currency)} por hora`}</p>
                        {courtIsMultiuse(court.sports) ? <small>Una cancha física y una agenda compartida entre sus deportes.</small> : null}
                        {(court.bookable || business.slug === "polideportivo-san-sebastian")
                          ? <Link className="button button--primary" href={`/reservar?negocio=${encodeURIComponent(business.slug)}&cancha=${encodeURIComponent(court.id)}`}>{court.bookable ? "Consultar horarios" : "Ver estado y consultar"} <b aria-hidden="true">→</b></Link>
                          : publicContact.phoneE164
                            ? <a className="button button--secondary" target="_blank" rel="noreferrer"
                                href={buildWhatsAppChatHref(publicContact.phoneE164, buildPublicInquiryMessage({ businessName: business.name, courtName: court.name, sportOptions: court.sports.map((sport) => sport.name), pending: true })) ?? undefined}>Consultar este campo ↗</a>
                            : <span className="business-court-pending">Consulta de horarios aún no habilitada</span>}
                      </article>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </div>
        </section>
        </>}
        {(siteContent.theme.sectionLayout ?? ["services", "gallery"]).map((sectionId) => contentSections.get(sectionId) ?? null)}
        <section className="platform-section platform-section--reviews"><div className="shell"><PublicReviewsSection reviews={reviewResult.reviews} ratingAverage={business.ratingAverage} reviewCount={business.reviewCount} loadFailed={reviewResult.loadFailed} /></div></section>
        </main>
        <BusinessSiteFooter businessName={business.name} businessSlug={business.slug} logoUrl={isSanSebastian ? SAN_SEBASTIAN_LOGO_URL : business.logoUrl} sports={sportNames} />
      </div>
    </div>
  );
}
