"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { courtIsMultiuse, courtSportLabel } from "@/lib/platform/courtLabels";

type Sport = { slug: string; name: string };
type Court = {
  id: string;
  name: string;
  sports: Sport[];
  bookable: boolean;
  priceText: string | null;
};

type Props = {
  businessName: string;
  businessSlug: string;
  city: string | null;
  coverImageUrl: string | null;
  coverAltText: string;
  address: string | null;
  mapHref: string | null;
  mapEmbedHref: string | null;
  contactPhone: string | null;
  whatsappHref: string | null;
  courts: Court[];
};

function PitchArt({ sport }: { sport: "futbol" | "voley" }) {
  return (
    <div className="ss-cinema-pitch__board" key={sport} aria-label={`Ilustración conceptual de cancha de ${sport === "futbol" ? "fútbol" : "vóley"}`} role="img">
      <div className="ss-cinema-pitch__turf">
        <svg viewBox="0 0 660 400" aria-hidden="true" focusable="false" className="ss-cinema-pitch__lines">
          <rect x="35" y="30" width="590" height="340" rx="2" fill="none" stroke="currentColor" strokeWidth="4" />
          {sport === "futbol" ? <>
            <path d="M330 30V370" fill="none" stroke="currentColor" strokeWidth="4" />
            <circle cx="330" cy="200" r="73" fill="none" stroke="currentColor" strokeWidth="4" />
            <circle cx="330" cy="200" r="5" fill="currentColor" />
            <rect x="35" y="104" width="96" height="192" fill="none" stroke="currentColor" strokeWidth="4" />
            <rect x="529" y="104" width="96" height="192" fill="none" stroke="currentColor" strokeWidth="4" />
            <rect x="35" y="148" width="34" height="104" fill="none" stroke="currentColor" strokeWidth="4" />
            <rect x="591" y="148" width="34" height="104" fill="none" stroke="currentColor" strokeWidth="4" />
            <path d="M131 143A73 73 0 0 1 131 257M529 143A73 73 0 0 0 529 257" fill="none" stroke="currentColor" strokeWidth="4" />
          </> : <>
            <path d="M330 30V370M230 30V370M430 30V370" fill="none" stroke="currentColor" strokeWidth="4" />
            <path d="M330 20V380" fill="none" stroke="currentColor" strokeWidth="11" strokeDasharray="7 5" opacity=".55" />
            <circle cx="330" cy="30" r="7" fill="currentColor" />
            <circle cx="330" cy="370" r="7" fill="currentColor" />
          </>}
        </svg>
      </div>
    </div>
  );
}

export function SanSebastianCinematic({
  businessName, businessSlug, city, coverImageUrl, coverAltText,
  address, mapHref, mapEmbedHref, contactPhone, whatsappHref, courts,
}: Props) {
  const [sport, setSport] = useState<"futbol" | "voley">("futbol");
  const [activeIndex, setActiveIndex] = useState(0);
  const activeCourt = courts[activeIndex] ?? courts[0];
  const allMultiuse = courts.length > 0 && courts.every((court) => courtIsMultiuse(court.sports));
  const reservationRoot = `/reservar?negocio=${encodeURIComponent(businessSlug)}`;
  const bookingSport = activeCourt?.sports.some((item) => item.slug === sport)
    ? sport : activeCourt?.sports[0]?.slug;
  const reserveHref = activeCourt
    ? `${reservationRoot}&cancha=${encodeURIComponent(activeCourt.id)}${bookingSport ? `&deporte=${encodeURIComponent(bookingSport)}` : ""}`
    : reservationRoot;
  const sportChoices = useMemo(() => [
    { slug: "futbol" as const, label: "Fútbol" },
    { slug: "voley" as const, label: "Vóley" },
  ], []);

  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".ss-cinema-world");
    if (!root || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const sections = root.querySelectorAll<HTMLElement>("[data-ss-reveal]");
    if (!sections.length || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("ss-is-visible");
          observer.unobserve(entry.target);
        }
      }
    }, { threshold: .12, rootMargin: "0px 0px -35px 0px" });
    sections.forEach((element) => {
      if (element.getBoundingClientRect().top < window.innerHeight * .91) element.classList.add("ss-is-visible");
      else observer.observe(element);
    });
    root.classList.add("ss-motion-ready");
    return () => { observer.disconnect(); root.classList.remove("ss-motion-ready"); };
  }, []);

  const chooseRelative = (direction: -1 | 1) => {
    setActiveIndex((current) => (current + direction + courts.length) % courts.length);
  };

  const sportSelector = <div className="ss-cinema-sports__switch" role="group" aria-label="Ver deporte en la representación gráfica">
            {sportChoices.map((option) => <button key={option.slug} type="button"
              className={sport === option.slug ? "is-selected" : ""}
              aria-pressed={sport === option.slug} onClick={() => setSport(option.slug)}>{option.label}</button>)}
          </div>;

  return <div className="ss-cinema-experience">
    <section className="ss-cinema-hero" aria-labelledby="ss-cinema-title">

      <div className="shell ss-cinema-hero__content">
        <div className="ss-cinema-hero__copy">
          <div className="ss-cinema-hero__eyeline">{city ?? "Cajamarca"}, Perú</div>
          <h1 id="ss-cinema-title">El partido empieza <em>aquí.</em></h1>
          <p>{allMultiuse ? "Campos multiuso para fútbol y vóley: cada campo tiene una sola agenda compartida." : "Canchas de fútbol y vóley para organizar tu próximo partido con amigos."}</p>
          {!coverImageUrl ? <div className="ss-cinema-hero__sport-picker">{sportSelector}</div> : null}
          <div className="ss-cinema-hero__actions">
            <a className="ss-cinema-button ss-cinema-button--primary" href="#canchas">Explorar los campos <span aria-hidden="true">↗</span></a>
            <Link className="ss-cinema-button ss-cinema-button--outline" href={`${reservationRoot}&deporte=${encodeURIComponent(sport)}`}>Consultar horarios <span aria-hidden="true">→</span></Link>
          </div>
        </div>
        <figure className="ss-cinema-hero__visual" id={!coverImageUrl ? "experiencia" : undefined}>
          {coverImageUrl ? <Image className="ss-cinema-hero__photo" src={coverImageUrl} alt={coverAltText} fill sizes="(max-width: 700px) 100vw, 52vw" priority /> : <><PitchArt sport={sport} /><figcaption>Representación gráfica de la cancha</figcaption></>}
        </figure>
      </div>
    </section>

    <section className="ss-cinema-proof" aria-label="Información principal">
      <div className="shell ss-cinema-proof__grid">
        <div><span><Icon name="court" size={25} /></span><p><strong>{courts.length} {courts.length === 1 ? "campo" : "campos"}{allMultiuse ? " multiuso" : ""}</strong><small>{allMultiuse ? "Una agenda por campo físico" : "Elige tu campo"}</small></p></div>
        <div><span><Icon name="ball" size={25} /></span><p><strong>Fútbol y vóley</strong><small>Organiza el deporte que prefieras</small></p></div>
        <div><span><Icon name="clock" size={25} /></span><p><strong>De 08:00 a 23:00</strong><small>Atención de lunes a domingo</small></p></div>
        <div><span><Icon name="whatsapp" size={25} /></span><p><strong>Consulta directa</strong><small>Coordina tu turno por WhatsApp</small></p></div>
      </div>
    </section>

    {coverImageUrl ? <section className="ss-cinema-sports ss-cinema-sports--cards" id="experiencia" aria-labelledby="ss-cinema-sports-title">
      <div className="shell">
        <header className="ss-cinema-sports__heading" data-ss-reveal>
          <p>POLIDEPORTIVO SAN SEBASTIÁN</p>
          <h2 id="ss-cinema-sports-title">{allMultiuse ? "Canchas multiuso." : "Canchas deportivas."} <em>Un solo lugar para competir.</em></h2>
          <span>Escoge tu deporte, revisa los horarios disponibles y reserva tu turno.</span>
        </header>
        <div className="ss-cinema-sports__cards" data-ss-reveal>
          {sportChoices.map((option) => {
            const sportName = option.label;
            const imageSrc = option.slug === "voley" ? "/images/san-sebastian-voley-real.webp" : coverImageUrl;
            const matchingCourt = courts.find((court) => court.sports.some((entry) => entry.slug === option.slug));
            const href = matchingCourt
              ? `${reservationRoot}&cancha=${encodeURIComponent(matchingCourt.id)}&deporte=${encodeURIComponent(option.slug)}`
              : `${reservationRoot}&deporte=${encodeURIComponent(option.slug)}`;
            return <Link className="ss-cinema-sport-card" href={href} key={option.slug}>
              <Image src={imageSrc} alt={`${matchingCourt && courtIsMultiuse(matchingCourt.sports) ? "Campo multiuso para" : "Cancha de"} ${sportName} en ${businessName}`} fill sizes="(max-width: 700px) 100vw, 50vw" />
              <span className="ss-cinema-sport-card__shade" aria-hidden="true" />
              <span className="ss-cinema-sport-card__top"><Icon name={option.slug === "futbol" ? "ball" : "court"} size={25} /> {sportName}</span>
              <span className="ss-cinema-sport-card__bottom"><span><b>Desde S/30</b><small>Ver horarios</small></span><i aria-hidden="true">→</i></span>
            </Link>;
          })}
        </div>
        <div className="ss-cinema-sports__action" data-ss-reveal>
          <Link className="ss-cinema-button ss-cinema-button--primary" href={reservationRoot}>Reservar ahora <span aria-hidden="true">→</span></Link>
        </div>
      </div>
    </section> : null}

    <section className="ss-cinema-fields" id="canchas" aria-labelledby="ss-cinema-fields-title">
      <div className="shell ss-cinema-fields__inner">
        <div className="ss-cinema-fields__heading" data-ss-reveal>
          <h2 id="ss-cinema-fields-title">Elige tu campo</h2>
          <p>Selecciona el campo para conocer su estado y consultar disponibilidad.</p>
        </div>
        <div className="ss-cinema-fields__stage" data-ss-reveal>
          <div className="ss-cinema-fields__deck" role="group" aria-label="Seleccionar Campo 1 o Campo 2">
            {courts.map((court, index) => {
              const selected = index === activeIndex;
              const relative = selected ? "is-front" : index < activeIndex ? "is-before" : "is-after";
              return <button className={`ss-cinema-field-card ${relative}`} type="button" key={court.id}
                aria-pressed={selected} onClick={() => setActiveIndex(index)} aria-label={`Mostrar ${court.name}`}>
                <span className="ss-cinema-field-card__art">
                  {index === 0 && coverImageUrl ? <Image src={coverImageUrl} fill sizes="(max-width: 720px) 85vw, 520px" alt="" /> : <span className="ss-cinema-field-card__synthetic" aria-hidden="true"><span /></span>}
                  <span className="ss-cinema-field-card__shade" />
                  <span className="ss-cinema-field-card__brand">{index === 0 && coverImageUrl ? "Foto del complejo" : "Vista ilustrativa"}</span>
                  <span className="ss-cinema-field-card__title">{court.name}</span>
                  <span className="ss-cinema-field-card__sports"><span>{courtSportLabel(court.sports)}</span></span>
                  <span className="ss-cinema-field-card__edge" aria-hidden="true" />
                </span>
              </button>;
            })}
          </div>
          <div className="ss-cinema-fields__controls">
            <button type="button" onClick={() => chooseRelative(-1)} aria-label="Campo anterior" disabled={courts.length < 2}>←</button>
            <span>{String(activeIndex + 1).padStart(2, "0")} <i /> {String(courts.length).padStart(2, "0")}</span>
            <button type="button" onClick={() => chooseRelative(1)} aria-label="Campo siguiente" disabled={courts.length < 2}>→</button>
          </div>
        </div>
        {activeCourt ? <div className="ss-cinema-fields__detail" data-ss-reveal aria-live="polite">
          <div>
            <span className="ss-cinema-fields__status">{activeCourt.bookable ? "AGENDA DISPONIBLE PARA CONSULTAR" : "HORARIOS POR CONFIRMAR"}</span>
            <h3>{activeCourt.name}</h3>
            <p>{courtSportLabel(activeCourt.sports)}{courtIsMultiuse(activeCourt.sports) ? " · Una sola agenda para todos sus deportes." : ""}</p>
            <p>{activeCourt.bookable ? "Elige el deporte, el día y cuántas horas deseas jugar." : "Todavía no hay horarios ni tarifas publicados. Puedes explorar la pizarra del campo."}{whatsappHref ? " Si necesitas confirmar la disponibilidad, consulta directamente por WhatsApp." : ""}</p>
            {activeCourt.priceText && activeCourt.bookable ? <span className="ss-cinema-fields__price">{activeCourt.priceText}</span> : null}
          </div>
          <Link className="ss-cinema-button ss-cinema-button--primary" href={reserveHref}>{activeCourt.bookable ? "Ver horarios del campo" : "Explorar su pizarra"} <span aria-hidden="true">↗</span></Link>
        </div> : null}
      </div>
    </section>

    <section className="ss-cinema-visit" id="contacto" aria-labelledby="ss-cinema-visit-title">
      <div className="shell ss-cinema-visit__grid" data-ss-reveal>
        <div className="ss-cinema-visit__copy">
          <p className="ss-cinema-visit__eyeline">Polideportivo San Sebastián · Cajamarca</p>
          <h2 id="ss-cinema-visit-title">Ven a jugar con tu equipo</h2>
          <p className="ss-cinema-visit__intro">Revisa los horarios de los dos campos y coordina tu turno directamente con el polideportivo.</p>
          <div className="ss-cinema-visit__facts">
            <div><span aria-hidden="true"><Icon name="location" size={20} /></span><p><small>Ubicación</small><strong>{address ?? "Dirección por confirmar"}{city ? `, ${city}` : ""}</strong></p></div>
            {contactPhone ? <a href={`tel:${contactPhone}`}><span aria-hidden="true"><Icon name="phone" size={20} /></span><p><small>Teléfono</small><strong>{contactPhone}</strong></p></a> : null}
            {whatsappHref ? <a href={whatsappHref} target="_blank" rel="noopener noreferrer"><span aria-hidden="true"><Icon name="whatsapp" size={20} /></span><p><small>WhatsApp</small><strong>Consulta disponibilidad</strong></p></a> : null}
          </div>
          <div className="ss-cinema-visit__actions">
            <a className="ss-cinema-button ss-cinema-button--dark" href="#canchas">Ver horarios <span aria-hidden="true">→</span></a>
            {mapHref ? <a className="ss-cinema-button ss-cinema-button--line" href={mapHref} target="_blank" rel="noopener noreferrer">Abrir en Google Maps <span aria-hidden="true">↗</span></a> : null}
          </div>
        </div>
        <div className="ss-cinema-map-card">
          {mapEmbedHref ? <iframe src={mapEmbedHref} title={`Mapa de ${businessName} en Cajamarca`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" /> : null}
          <a className="ss-cinema-map-card__label" href={mapHref ?? undefined} target="_blank" rel="noopener noreferrer">
            <span aria-hidden="true"><Icon name="location" size={20} /></span>
            <p><strong>{businessName}</strong><small>{address ?? "Cajamarca"}</small></p>
            <b aria-hidden="true">↗</b>
          </a>
        </div>
      </div>
    </section>
  </div>;
}
