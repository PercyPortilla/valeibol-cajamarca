"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PlatformCatalogItem } from "@/lib/data/repositories/platformRepository";
import { Icon } from "@/components/ui/Icon";
import { PlatformAssetIcon } from "@/components/platform/PlatformAssetIcon";

import { SupabaseAvailabilityRepository } from "@/lib/data/repositories/supabaseAvailabilityRepository";
import { businessTodayDateKey } from "@/lib/availability";
import { consecutiveAvailableEnd } from "@/lib/availabilitySelection";
import { isPastLocalStart } from "@/lib/booking";
import { createPublicBrowserSupabaseClient } from "@/lib/data/supabase/browser";
const lastClick = new Map<string,number>();
function recordClick(slug:string,action:"map_open"|"complex_visit"){
  const key=slug+":"+action;const now=Date.now();
  if(now-(lastClick.get(key)??0)<10000)return;
  lastClick.set(key,now);
  try { void Promise.resolve(createPublicBrowserSupabaseClient().rpc("record_platform_click",{p_business_slug:slug,p_action:action})).catch(()=>{}); } catch {}
}
type MapStatus = "available" | "limited" | "full" | "unknown";
const statusLabel: Record<MapStatus,string> = {available:"Disponible",limited:"Limitada",full:"Sin turno libre",unknown:"Por confirmar"};
type Props = { catalog: PlatformCatalogItem[]; sportSlug: string };

type MapPlace = {
  id: string;
  businessSlug: string;
  businessName: string;
  venueName: string;
  city: string | null;
  address: string | null;
  latitude: number;
  longitude: number;
  logoUrl: string | null;
  coverImageUrl: string | null;
  coverAltText: string | null;
  sports: { slug: string; name: string }[];
};

type VisitorLocation = { latitude: number; longitude: number; accuracy: number };

function isCoordinate(value: number | null, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

function markerGlyph(sports: MapPlace["sports"]) {
  const slugs = new Set(sports.map((sport) => sport.slug));
  if (slugs.has("voley") || slugs.has("volley")) return "◌";
  if (slugs.has("basquet") || slugs.has("basket")) return "◉";
  return "⚽";
}

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character] ?? character);
}

function localCrest(place: MapPlace) {
  // These two are the approved, real brand assets already used by the platform.
  // Keep the map independent from an external-storage URL that can expire or deny hotlinks.
  if (place.businessSlug === "polideportivo-san-sebastian") return "/images/san-sebastian-logo.webp";
  if (place.businessSlug === "valeibol-cajamarca") return "/images/valeibol-logo.webp";
  return place.logoUrl;
}

function localCover(place: MapPlace) {
  // La ficha del mapa siempre debe conservar una fotografía del complejo,
  // incluso si el registro antiguo aún no tiene portada en Supabase.
  if (place.businessSlug === "polideportivo-san-sebastian") return "/images/san-sebastian-voley-real.webp";
  if (place.businessSlug === "valeibol-cajamarca") return "/images/valeibol-court-wide.webp";
  return place.coverImageUrl;
}

/** A compact crest: every business keeps its own visual identity on the map. */
function markerMedalMarkup(place: MapPlace) {
  const fallback = `<span class="caxas-marker-medal__glyph" aria-hidden="true">${markerGlyph(place.sports)}</span>`;
  const logoUrl = localCrest(place);
  const isWideLogo = place.businessSlug === "valeibol-cajamarca";
  const logo = logoUrl
    ? `<span class="caxas-marker-medal__logo${isWideLogo ? " caxas-marker-medal__logo--wide" : ""}" style="background-image:url('${escapeHtml(logoUrl)}')"></span>`
    : fallback;
  return `<span class="caxas-marker-medal" data-venue="${escapeHtml(place.id)}" data-availability="unknown" aria-hidden="true"><span class="caxas-marker-medal__ring"><span class="caxas-marker-medal__core">${logo}</span></span><span class="caxas-marker-medal__beacon"></span></span>`;
}

function makePlaces(catalog: PlatformCatalogItem[]): MapPlace[] {
  const grouped = new Map<string, MapPlace>();
  for (const row of catalog) {
    if (!isCoordinate(row.latitude, -90, 90) || !isCoordinate(row.longitude, -180, 180)) continue;
    const current = grouped.get(row.venueId) ?? {
      id: row.venueId,
      businessSlug: row.businessSlug,
      businessName: row.businessName,
      venueName: row.venueName,
      city: row.venueCity ?? row.businessCity,
      address: row.venueAddress,
      latitude: row.latitude,
      longitude: row.longitude,
      logoUrl: row.logoUrl,
      coverImageUrl: row.coverImageUrl,
      coverAltText: row.coverAltText,
      sports: [],
    };
    if (!current.sports.some((sport) => sport.slug === row.sportSlug)) current.sports.push({ slug: row.sportSlug, name: row.sportName });
    grouped.set(row.venueId, current);
  }
  return [...grouped.values()];
}

export function CajamarcaMap({ catalog, sportSlug }: Props) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const today = businessTodayDateKey(new Date(), "America/Lima");
  const [date,setDate] = useState(today);
  const [hour,setHour] = useState("");
  const [availability,setAvailability] = useState<Record<string,MapStatus>>({});
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fallbackRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("maplibre-gl").Map | null>(null);
  const markersRef = useRef<import("maplibre-gl").Marker[]>([]);
  const visitorMarkerRef = useRef<import("maplibre-gl").Marker | null>(null);
  const [selected, setSelected] = useState<MapPlace | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapUnavailable, setMapUnavailable] = useState(false);
  const [visitorLocation, setVisitorLocation] = useState<VisitorLocation | null>(null);
  const [locationStatus, setLocationStatus] = useState<"idle" | "locating" | "ready" | "denied" | "error">("idle");
  const places = useMemo(() => makePlaces(catalog), [catalog]);
  const visiblePlaces = useMemo(
    () => places.filter((place) => !sportSlug || place.sports.some((sport) => sport.slug === sportSlug)),
    [places, sportSlug],
  );

  useEffect(() => {
    let cancelled = false;
    const repo = new SupabaseAvailabilityRepository();
    async function refresh() {
      const slugs = [...new Set(visiblePlaces.map(place => place.businessSlug))];
      const snapshots = await Promise.all(slugs.map(async slug => {
        try { return [slug, await repo.getWeek({businessSlug:slug,referenceDateKey:date,todayDateKey:today})] as const; }
        catch { return [slug,null] as const; }
      }));
      if (cancelled) return;
      const bySlug = new Map(snapshots);
      const next: Record<string,MapStatus> = {};
      for (const place of visiblePlaces) {
        const snapshot = bySlug.get(place.businessSlug);
        const ids = [...new Set(catalog.filter(row => row.venueId === place.id && (!sportSlug || row.sportSlug === sportSlug)).map(row => row.courtId))];
        let free = 0, busy = 0, unknown = 0;
        for (const id of ids) {
          const court = snapshot?.courts.find(c => c.courtId === id);
          const day = court?.days.find(d => d.date === date);
          if (!court || !day || (snapshot?.isProvisional && !day.slots.length)) { unknown++; continue; }
          const slots = day.slots.filter(slot => (!hour || slot.start === hour) && !isPastLocalStart(date,slot.start,court.timezone));
          const eligible = slots.filter(slot => consecutiveAvailableEnd(day.slots,slot.start,60)).length;
          free += eligible;
          busy += Math.max(0,slots.length-eligible) || (eligible === 0 ? 1 : 0);
        }
        next[place.id] = free ? (busy || unknown ? "limited" : "available") : unknown ? "unknown" : "full";
      }
      setAvailability(next);
    }
    setAvailability({});
    void refresh();
    const interval = window.setInterval(refresh,60000);
    return () => {cancelled = true; window.clearInterval(interval);};
  }, [catalog,visiblePlaces,date,hour,sportSlug,today]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const update = () => section.querySelectorAll<HTMLElement>("[data-venue]").forEach(marker => {
      const status = availability[marker.dataset.venue ?? ""] ?? "unknown";
      marker.dataset.availability = status;
      const button = marker.closest("button");
      if (button) button.title = statusLabel[status];
    });
    update();
    const observer = new MutationObserver(update);
    observer.observe(section,{childList:true,subtree:true});
    return () => observer.disconnect();
  },[availability]);

  useEffect(() => {
    let disposed = false;
    let mapReachedIdle = false;
    let readinessTimeout: number | undefined;
    const canvas = document.createElement("canvas");
    if (!canvas.getContext("webgl2")) {
      setMapUnavailable(true);
      return;
    }
    void import("maplibre-gl").then((maplibregl) => {
      if (disposed || !containerRef.current) return;
      const first = places[0];
      const map = new maplibregl.Map({
        container: containerRef.current,
        style: "https://tiles.openfreemap.org/styles/dark",
        center: first ? [first.longitude, first.latitude] : [-78.5128, -7.1617],
        zoom: first ? 14 : 13,
        pitch: 48,
        bearing: -18,
      });
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
      map.once("load", () => {
        if (disposed) return;
        for (const layer of map.getStyle().layers ?? []) {
          if (layer.type !== "line" || !/(road|street|transport)/i.test(layer.id)) continue;
          try { map.setPaintProperty(layer.id, "line-color", "#a961ff"); } catch {}
        }
        for (const layer of map.getStyle().layers ?? []) {
          if (layer.type !== "fill-extrusion" && !/(building|structure)/i.test(layer.id)) continue;
          try { map.setPaintProperty(layer.id, "fill-extrusion-color", "#5d2a90"); } catch {}
        }
        setMapReady(true);
      });
      map.once("idle", () => { mapReachedIdle = true; });
      map.on("error", () => {
        setMapUnavailable(true);
      });
      readinessTimeout = window.setTimeout(() => {
        if (!mapReachedIdle) setMapUnavailable(true);
      }, 2200);
      mapRef.current = map;
    });
    return () => {
      disposed = true;
      if (readinessTimeout) window.clearTimeout(readinessTimeout);
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [places]);

  useEffect(() => {
    if (!mapReady || !mapRef.current || !visitorLocation) return;
    let cancelled = false;
    void import("maplibre-gl").then((maplibregl) => {
      if (cancelled || !mapRef.current) return;
      visitorMarkerRef.current?.remove();
      const element = document.createElement("span");
      element.className = "caxas-visitor-marker";
      element.setAttribute("role", "img");
      element.setAttribute("aria-label", "Tu ubicación aproximada");
      visitorMarkerRef.current = new maplibregl.Marker({ element, anchor: "center" })
        .setLngLat([visitorLocation.longitude, visitorLocation.latitude])
        .addTo(mapRef.current);
      mapRef.current.flyTo({ center: [visitorLocation.longitude, visitorLocation.latitude], zoom: Math.max(mapRef.current.getZoom(), 15), essential: true });
    });
    return () => { cancelled = true; };
  }, [mapReady, visitorLocation]);

  useEffect(() => {
    if (!mapUnavailable || !fallbackRef.current) return;
    let disposed = false;
    let fallbackMap: import("leaflet").Map | null = null;
    void import("leaflet").then((leaflet) => {
      if (disposed || !fallbackRef.current) return;
      const first = visiblePlaces[0];
      fallbackMap = leaflet.map(fallbackRef.current, { zoomControl: false, attributionControl: true }).setView(
        first ? [first.latitude, first.longitude] : [-7.1617, -78.5128],
        first ? 14 : 13,
      );
      leaflet.control.zoom({ position: "bottomright" }).addTo(fallbackMap);
      leaflet.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}", {
        // Este servicio solo publica detalle real hasta z16 en esta cobertura.
        // No permitir más zoom evita los cuadros "Map data not yet available".
        maxNativeZoom: 16,
        maxZoom: 16,
        attribution: "Tiles &copy; Esri — Esri, HERE, Garmin, FAO, NOAA, USGS, OpenStreetMap contributors, and the GIS User Community",
      }).addTo(fallbackMap);
      leaflet.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}", {
        maxNativeZoom: 16,
        maxZoom: 16,
        attribution: "",
      }).addTo(fallbackMap);
      const markers = visiblePlaces.map((place) => {
        const icon = leaflet.divIcon({
          className: "caxas-leaflet-marker-wrap",
          html: markerMedalMarkup(place),
          iconSize: [60, 66],
          iconAnchor: [30, 61],
        });
        return leaflet.marker([place.latitude, place.longitude], { icon, title: place.businessName })
          .on("click", () => {setSelected(place);recordClick(place.businessSlug,"map_open");})
          .addTo(fallbackMap!);
      });
      if (markers.length > 1) fallbackMap.fitBounds(leaflet.featureGroup(markers).getBounds(), { paddingTopLeft: [55, 105], paddingBottomRight: [75, 65], maxZoom: 15 });
      if (visitorLocation) {
        leaflet.circle([visitorLocation.latitude, visitorLocation.longitude], {
          radius: Math.max(visitorLocation.accuracy, 12),
          color: "#dca6ff",
          fillColor: "#a961ff",
          fillOpacity: 0.16,
          weight: 1,
        }).addTo(fallbackMap);
        const visitorIcon = leaflet.divIcon({
          className: "caxas-leaflet-visitor-wrap",
          html: '<span class="caxas-visitor-marker" aria-hidden="true"></span>',
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        });
        leaflet.marker([visitorLocation.latitude, visitorLocation.longitude], { icon: visitorIcon, title: "Tu ubicación aproximada" }).addTo(fallbackMap);
        fallbackMap.flyTo([visitorLocation.latitude, visitorLocation.longitude], Math.max(fallbackMap.getZoom(), 15));
      }
    });
    return () => { disposed = true; fallbackMap?.remove(); };
  }, [mapUnavailable, visiblePlaces, visitorLocation]);

  useEffect(() => {
    if (!mapReady || !mapRef.current || visiblePlaces.length < 2) return;
    let cancelled = false;
    void import("maplibre-gl").then((maplibregl) => {
      if (cancelled || !mapRef.current) return;
      const bounds = new maplibregl.LngLatBounds();
      visiblePlaces.forEach((place) => bounds.extend([place.longitude, place.latitude]));
      mapRef.current.fitBounds(bounds, { padding: { top: 105, bottom: 65, left: 55, right: 75 }, maxZoom: 15, duration: 0 });
    });
    return () => { cancelled = true; };
  }, [mapReady, visiblePlaces]);

  useEffect(() => {
    if (!mapReady || !mapRef.current) return;
    let cancelled = false;
    void import("maplibre-gl").then((maplibregl) => {
      if (cancelled || !mapRef.current) return;
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = visiblePlaces.map((place) => {
        const element = document.createElement("button");
        element.type = "button";
        element.className = "caxas-map-marker";
        element.setAttribute("aria-label", `Ver ${place.businessName}`);
        element.innerHTML = markerMedalMarkup(place);
        element.addEventListener("click", () => {
          setSelected(place);
          recordClick(place.businessSlug,"map_open");
          mapRef.current?.flyTo({ center: [place.longitude, place.latitude], zoom: 15.2, pitch: 56, essential: true });
        });
        return new maplibregl.Marker({ element, anchor: "bottom" }).setLngLat([place.longitude, place.latitude]).addTo(mapRef.current!);
      });
      if (selected && !visiblePlaces.some((place) => place.id === selected.id)) setSelected(null);
    });
    return () => { cancelled = true; };
  }, [mapReady, visiblePlaces]);

  const activePlace = selected && visiblePlaces.some((place) => place.id === selected.id) ? selected : null;
  const locateVisitor = () => {
    if (!("geolocation" in navigator)) {
      setLocationStatus("error");
      return;
    }
    setLocationStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setVisitorLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy: position.coords.accuracy });
        setLocationStatus("ready");
      },
      (error) => setLocationStatus(error.code === error.PERMISSION_DENIED ? "denied" : "error"),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 },
    );
  };

  return (
    <section ref={sectionRef} className="caxas-home-map" aria-label="Mapa de complejos deportivos habilitados en Cajamarca">
      {!mapUnavailable ? <div ref={containerRef} className="caxas-home-map__canvas" /> : <div ref={fallbackRef} className="caxas-home-map__canvas caxas-home-map__canvas--fallback" />}
      <div className="caxas-home-map__wash" aria-hidden="true" />
      <div className="caxas-home-map__label"><PlatformAssetIcon name="map" size={15} /> Cajamarca, Perú</div>
      <button className="caxas-home-map__locate" type="button" onClick={locateVisitor} disabled={locationStatus === "locating"}>
        <PlatformAssetIcon name="map" size={15} /> {locationStatus === "locating" ? "Ubicando…" : "Mi ubicación"}
      </button>
      <div className="caxas-home-map__count"><PlatformAssetIcon name="stadium" size={15} /> {visiblePlaces.length} {visiblePlaces.length === 1 ? "sede con ubicación" : "sedes con ubicación"}</div>
      <div className="caxas-map-availability">
        <label>Fecha <input aria-label="Fecha de disponibilidad" type="date" min={today} value={date} onChange={e=>{if(e.target.value && e.target.value>=today)setDate(e.target.value)}}/></label>
        <label>Hora <select aria-label="Hora de disponibilidad" value={hour} onChange={e=>setHour(e.target.value)}><option value="">Todo el día</option>{Array.from({length:24},(_,i)=>`${String(i).padStart(2,"0")}:00`).map(h=><option key={h} value={h}>{h}</option>)}</select></label>
        <div className="caxas-map-legend">{Object.entries(statusLabel).map(([key,label])=><span key={key} data-status={key}><i/>{label}</span>)}</div>
      </div>
      {locationStatus === "denied" ? <p className="caxas-home-map__location-note" role="status">No compartiste tu ubicación. Puedes activarla desde el navegador.</p> : null}
      {locationStatus === "error" ? <p className="caxas-home-map__location-note" role="status">No pudimos encontrar tu ubicación en este momento.</p> : null}

      {activePlace ? (
        <article className="caxas-map-card">
          {localCover(activePlace) ? <img src={localCover(activePlace)!} alt={activePlace.coverAltText || `Instalaciones de ${activePlace.businessName}`} /> : <div className="caxas-map-card__image" aria-hidden="true"><Icon name="court" size={28} /></div>}
          <div className="caxas-map-card__body">
            <p><Icon name="location" size={13} /> {activePlace.address || activePlace.city || "Cajamarca, Perú"}</p>
            <h2>{activePlace.businessName}</h2>
            {activePlace.venueName !== activePlace.businessName ? <small>{activePlace.venueName}</small> : null}
            <small className="caxas-map-card__availability">{statusLabel[availability[activePlace.id] ?? "unknown"]} · {hour || "turnos de 1 h"}</small>
            <div className="caxas-map-card__sports">{activePlace.sports.map((sport) => <span key={sport.slug}>{sport.name}</span>)}</div>
            <Link href={`/complejo/${activePlace.businessSlug}`} onClick={()=>recordClick(activePlace.businessSlug,"complex_visit")}>Ver complejo <span aria-hidden="true">→</span></Link>
          </div>
          <button className="caxas-map-card__close" type="button" aria-label="Cerrar detalle" onClick={() => setSelected(null)}>×</button>
        </article>
      ) : !visiblePlaces.length ? (
        <div className="caxas-home-map__empty"><strong>No hay sedes habilitadas con ubicación para este filtro.</strong><span>Las nuevas sedes aparecerán aquí cuando se registren sus coordenadas reales.</span></div>
      ) : null}
      {!mapUnavailable ? <span className="caxas-home-map__credit">Mapa © OpenStreetMap contributors</span> : null}
    </section>
  );
}
