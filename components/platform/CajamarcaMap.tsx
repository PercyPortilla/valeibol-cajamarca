"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PlatformCatalogItem } from "@/lib/data/repositories/platformRepository";
import { Icon } from "@/components/ui/Icon";
import { PlatformAssetIcon } from "@/components/platform/PlatformAssetIcon";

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
  return `<span class="caxas-marker-medal" aria-hidden="true"><span class="caxas-marker-medal__ring"><span class="caxas-marker-medal__core">${logo}</span></span><span class="caxas-marker-medal__beacon"></span></span>`;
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
          .on("click", () => setSelected(place))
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
          mapRef.current?.flyTo({ center: [place.longitude, place.latitude], zoom: 15.2, pitch: 56, essential: true });
        });
        return new maplibregl.Marker({ element, anchor: "bottom" }).setLngLat([place.longitude, place.latitude]).addTo(mapRef.current!);
      });
      if (selected && !visiblePlaces.some((place) => place.id === selected.id)) setSelected(null);
    });
    return () => { cancelled = true; };
  }, [mapReady, visiblePlaces, selected]);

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
    <section className="caxas-home-map" aria-label="Mapa de complejos deportivos habilitados en Cajamarca">
      {!mapUnavailable ? <div ref={containerRef} className="caxas-home-map__canvas" /> : <div ref={fallbackRef} className="caxas-home-map__canvas caxas-home-map__canvas--fallback" />}
      <div className="caxas-home-map__wash" aria-hidden="true" />
      <div className="caxas-home-map__label"><PlatformAssetIcon name="map" size={15} /> Cajamarca, Perú</div>
      <button className="caxas-home-map__locate" type="button" onClick={locateVisitor} disabled={locationStatus === "locating"}>
        <PlatformAssetIcon name="map" size={15} /> {locationStatus === "locating" ? "Ubicando…" : "Mi ubicación"}
      </button>
      <div className="caxas-home-map__count"><PlatformAssetIcon name="stadium" size={15} /> {visiblePlaces.length} {visiblePlaces.length === 1 ? "sede con ubicación" : "sedes con ubicación"}</div>
      {locationStatus === "denied" ? <p className="caxas-home-map__location-note" role="status">No compartiste tu ubicación. Puedes activarla desde el navegador.</p> : null}
      {locationStatus === "error" ? <p className="caxas-home-map__location-note" role="status">No pudimos encontrar tu ubicación en este momento.</p> : null}

      {activePlace ? (
        <article className="caxas-map-card">
          {localCover(activePlace) ? <img src={localCover(activePlace)!} alt={activePlace.coverAltText || `Instalaciones de ${activePlace.businessName}`} /> : <div className="caxas-map-card__image" aria-hidden="true"><Icon name="court" size={28} /></div>}
          <div className="caxas-map-card__body">
            <p><Icon name="location" size={13} /> {activePlace.address || activePlace.city || "Cajamarca, Perú"}</p>
            <h2>{activePlace.businessName}</h2>
            {activePlace.venueName !== activePlace.businessName ? <small>{activePlace.venueName}</small> : null}
            <div className="caxas-map-card__sports">{activePlace.sports.map((sport) => <span key={sport.slug}>{sport.name}</span>)}</div>
            <Link href={`/complejo/${activePlace.businessSlug}`}>Ver complejo <span aria-hidden="true">→</span></Link>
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
