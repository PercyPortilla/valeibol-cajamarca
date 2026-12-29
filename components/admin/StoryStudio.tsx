"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getStoryData } from "@/app/admin/(protected)/publicaciones/actions";
import { addDays } from "@/lib/availability";
import { subscribeToPublicAvailabilityChanges } from "@/lib/data/availabilityRealtime";

type StoryData = Awaited<ReturnType<typeof getStoryData>>;
type Day = StoryData["courts"][number]["days"][number];

function dateLabel(date: string) {
  return new Intl.DateTimeFormat("es-PE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
}
function ranges(slots: Day["slots"]) {
  return slots.reduce<{ start: string; end: string }[]>((result, slot) => {
    const previous = result[result.length - 1];
    if (previous?.end === slot.start) previous.end = slot.end;
    else result.push({ ...slot });
    return result;
  }, []);
}
function imageUrl(url: string) {
  if (!url) return "";
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  try { if (new URL(url).protocol === "https:") return `/_next/image?url=${encodeURIComponent(url)}&w=1080&q=75`; } catch { /* imagen no válida */ }
  return "";
}
async function loadImage(url: string): Promise<HTMLImageElement | null> {
  const src = imageUrl(url);
  if (!src) return null;
  return new Promise(resolve => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}
function textFit(ctx: CanvasRenderingContext2D, text: string, max: number, x: number, y: number, size: number, weight = 700) {
  let fontSize = size;
  do { ctx.font = `${weight} ${fontSize}px Arial, sans-serif`; if (ctx.measureText(text).width <= max) break; fontSize -= 2; } while (fontSize > 28);
  ctx.fillText(text, x, y, max);
}
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.fill();
}
function accentTextColor(color: string) {
  const hex = /^#[0-9a-f]{6}$/i.test(color) ? color.slice(1) : "888888";
  const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
  return .299 * r + .587 * g + .114 * b > 150 ? "#101016" : "#ffffff";
}
async function paint(canvas: HTMLCanvasElement, data: StoryData, court: StoryData["courts"][number], day: Day, venue: string, type: string, promotion: string, template: string) {
  canvas.width = 1080; canvas.height = 1920;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo crear la imagen.");
  const [photo, logo] = await Promise.all([loadImage(data.photo), loadImage(data.logo)]);
  ctx.fillStyle = template === "editorial" ? "#18221c" : "#101016"; ctx.fillRect(0, 0, 1080, 1920);
  if (photo) {
    const scale = Math.max(1080 / photo.width, 760 / photo.height);
    ctx.drawImage(photo, (1080 - photo.width * scale) / 2, 0, photo.width * scale, photo.height * scale);
  }
  const gradient = ctx.createLinearGradient(0, 0, 0, 830);
  gradient.addColorStop(0, "rgba(8,10,14,.35)"); gradient.addColorStop(1, template === "editorial" ? "#18221c" : "#101016");
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 1080, 830);
  ctx.fillStyle = data.accent; ctx.fillRect(76, 610, 90, 7);
  if (logo) {
    ctx.save(); ctx.fillStyle = "#fff"; roundRect(ctx, 76, 76, 150, 150, 25);
    const scale = Math.min(118 / logo.width, 118 / logo.height);
    ctx.drawImage(logo, 151 - logo.width * scale / 2, 151 - logo.height * scale / 2, logo.width * scale, logo.height * scale); ctx.restore();
  }
  ctx.fillStyle = "#fff"; textFit(ctx, data.businessName, logo ? 670 : 900, logo ? 255 : 76, 150, 45);
  ctx.fillStyle = "#ddd"; textFit(ctx, venue, logo ? 670 : 900, logo ? 255 : 76, 202, 30, 400);
  ctx.fillStyle = "#fff"; textFit(ctx, type === "oferta" ? "HORARIOS Y OFERTA" : "HORARIOS DISPONIBLES", 920, 76, 700, 60, 800);
  ctx.fillStyle = "#f5f5f7"; textFit(ctx, dateLabel(day.date).toLocaleUpperCase("es-PE"), 920, 76, 770, 44, 700);
  ctx.fillStyle = "#fff"; textFit(ctx, court.name, 920, 76, 862, 45);
  const items = ranges(day.slots);
  ctx.fillStyle = template === "editorial" ? "#293a30" : "#20212a"; roundRect(ctx, 76, 910, 928, 550, template === "editorial" ? 4 : 28);
  if (!items.length) { ctx.fillStyle = "#eee"; textFit(ctx, "Sin horarios disponibles", 810, 112, 1000, 38); }
  items.slice(0, 8).forEach((item, index) => {
    const y = 980 + index * 57;
    ctx.fillStyle = data.accent; ctx.beginPath(); ctx.arc(120, y - 10, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; textFit(ctx, `${item.start} – ${item.end}`, 780, 150, y, 38, 600);
  });
  if (items.length > 8) { ctx.fillStyle = "#ddd"; textFit(ctx, `Y ${items.length - 8} franjas más · consulta en línea`, 810, 112, 1422, 27, 500); }
  const price = (light: "without_lights" | "with_lights") => {
    const matches = day.prices.filter(p => p.lighting === light);
    return matches.length === 1 && Number.isFinite(matches[0].amount) ? `${matches[0].currency === "PEN" ? "S/" : matches[0].currency} ${matches[0].amount}/h` : null;
  };
  const prices = [["Sin luz", price("without_lights")], ["Con luz", price("with_lights")]].filter(item => item[1]).map(item => item.join(" ")).join("   ·   ");
  ctx.fillStyle = "#f4f4f5"; textFit(ctx, prices || "Tarifa por consultar", 920, 76, 1535, 31, 600);
  if (type === "oferta" && promotion.trim()) { ctx.fillStyle = data.accent; textFit(ctx, promotion.trim(), 920, 76, 1605, 36, 700); }
  ctx.fillStyle = data.accent; roundRect(ctx, 76, 1665, 928, 98, 22);
  ctx.fillStyle = accentTextColor(data.accent); textFit(ctx, "CONSULTA Y RESERVA EN CAXAS", 840, 115, 1728, 34, 800);
  ctx.fillStyle = "#ddd"; textFit(ctx, `caxas-sportcenter.vercel.app/complejo/${data.slug}`, 928, 76, 1810, 24, 400);
  if (data.phone) textFit(ctx, `WhatsApp ${data.phone}`, 928, 76, 1850, 24, 400);
  ctx.fillStyle = "#aaa"; textFit(ctx, "Disponibilidad sujeta a cambios · Consulta antes de reservar", 928, 76, 1890, 21, 400);
  return { photoMissing: !photo, logoMissing: !logo };
}

export function StoryStudio({ today }: { today: string }) {
  const [from, setFrom] = useState(today), [to, setTo] = useState(today);
  const [venueId, setVenueId] = useState(""), [courtId, setCourtId] = useState(""), [date, setDate] = useState(today);
  const [type, setType] = useState("disponibilidad"), [promotion, setPromotion] = useState(""), [template, setTemplate] = useState("deportiva");
  const [data, setData] = useState<StoryData | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(false), [notice, setNotice] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null), sequence = useRef(0);
  const refresh = useCallback(async () => {
    const current = ++sequence.current;
    try { const next = await getStoryData(from, to); if (current === sequence.current) { setData(next); setError(""); } return next; }
    catch { if (current === sequence.current) { setData(null); setError("No se pudo consultar la pizarra. Comprueba el rango y vuelve a intentarlo."); } return null; }
  }, [from, to]);
  useEffect(() => {
    void refresh();
    const requestSequence = sequence;
    const timer = window.setInterval(() => void refresh(), 20000);
    const visible = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", visible);
    return () => { ++requestSequence.current; window.clearInterval(timer); document.removeEventListener("visibilitychange", visible); };
  }, [refresh]);
  useEffect(() => subscribeToPublicAvailabilityChanges(data?.businessId ?? null, () => void refresh()), [data?.businessId, refresh]);
  const venue = data?.venues.find(v => v.id === venueId) ?? data?.venues[0];
  const courts = useMemo(() => data?.courts.filter(c => venue?.courtIds.includes(c.id)) ?? [], [data, venue]);
  const court = courts.find(c => c.id === courtId) ?? courts[0];
  const selectedDay = court?.days.find(d => d.date === date) ?? court?.days[0];
  useEffect(() => {
    if (!canvas.current || !data || !court || !selectedDay) return;
    let active = true;
    const output = document.createElement("canvas");
    void paint(output, data, court, selectedDay, venue?.name ?? "", type, promotion, template).then(warning => {
      if (active && canvas.current) {
        canvas.current.width = output.width; canvas.current.height = output.height;
        canvas.current.getContext("2d")?.drawImage(output, 0, 0);
        setNotice(warning.logoMissing || warning.photoMissing ? "No se pudo cargar una imagen de marca; revisa el diseño antes de compartir." : "");
      }
    });
    return () => { active = false; };
  }, [data, court, selectedDay, venue?.name, type, promotion, template]);
  async function makeFile() {
    if (!data || !court || !selectedDay || selectedDay.provisional) return null;
    setBusy(true); setError("");
    try {
      const latest = await getStoryData(from, to);
      const nextCourt = latest.courts.find(c => c.id === court.id);
      const nextDay = nextCourt?.days.find(d => d.date === selectedDay.date);
      if (!nextCourt || !nextDay || nextDay.provisional || JSON.stringify(nextDay) !== JSON.stringify(selectedDay)) {
        setData(latest); setNotice("La agenda cambió. Revisa la vista previa actualizada y vuelve a intentarlo."); return null;
      }
      const output = document.createElement("canvas");
      const warnings = await paint(output, latest, nextCourt, nextDay, venue?.name ?? "", type, promotion, template);
      if (warnings.logoMissing || warnings.photoMissing) { setError("No se pudo cargar el logo o la foto configurados. Vuelve a intentarlo antes de descargar."); return null; }
      const blob = await new Promise<Blob | null>(resolve => output.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("image");
      return new File([blob], `caxas-${selectedDay.date}.png`, { type: "image/png" });
    } catch { setError("No se pudo confirmar la disponibilidad. Inténtalo de nuevo antes de compartir."); return null; }
    finally { setBusy(false); }
  }
  async function download() {
    const file = await makeFile(); if (!file) return;
    const url = URL.createObjectURL(file), link = document.createElement("a");
    link.href = url; link.download = file.name; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function share() {
    const file = await makeFile(); if (!file) return;
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: data?.businessName }); return; } catch (e) { if (e instanceof Error && e.name === "AbortError") return; }
    }
    setNotice("Tu navegador no puede compartir la imagen directamente. Descárgala y adjúntala en tu historia de WhatsApp o Instagram.");
  }
  const disabled = !data || !court || !selectedDay || selectedDay.provisional || busy || (type === "oferta" && !promotion.trim());
  return <div className="story-studio"><div className="story-controls">
    <section className="story-panel"><h2>Prepara tu publicación</h2><fieldset disabled={busy}>
      <label>Sede<select value={venue?.id ?? ""} onChange={e => { setVenueId(e.target.value); setCourtId(""); }}>{data?.venues.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
      <div className="story-grid"><label>Desde<input type="date" min={today} value={from} onChange={e => { setData(null); setFrom(e.target.value); setTo(e.target.value); setDate(e.target.value); }} /></label><label>Hasta<input type="date" min={from} max={addDays(from || today, 6)} value={to} onChange={e => { setData(null); setTo(e.target.value); }} /></label></div>
      <label>Tipo de publicación<select value={type} onChange={e => setType(e.target.value)}><option value="disponibilidad">Disponibilidad</option><option value="oferta">Disponibilidad y oferta</option></select></label>
      <label>Plantilla<select value={template} onChange={e => setTemplate(e.target.value)}><option value="deportiva">Deportiva oscura</option><option value="editorial">Editorial</option></select></label>
      {type === "oferta" ? <label>Texto de la oferta<input value={promotion} maxLength={65} onChange={e => setPromotion(e.target.value)} placeholder="Ej. Promoción para equipos" /><small>Escribe solo promociones vigentes y confirmadas.</small></label> : null}
      <label>Cancha<select value={court?.id ?? ""} onChange={e => setCourtId(e.target.value)}>{courts.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Día de la historia<select value={selectedDay?.date ?? ""} onChange={e => setDate(e.target.value)}>{court?.days.map(d => <option key={d.date} value={d.date}>{dateLabel(d.date)}</option>)}</select></label>
      <p className="story-note">Se crea una historia por cancha y día. Los horarios se consultan de nuevo antes de descargar o compartir.{data ? ` Última consulta: ${new Intl.DateTimeFormat("es-PE", { timeZone: data.timezone, hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date(data.generatedAt))}.` : ""}</p>
      {data?.local ? <p className="story-alert">Modo de prueba: estos datos no representan reservas reales.</p> : null}
      {selectedDay?.provisional ? <p className="story-alert">El horario de este día es provisional. Confírmalo en la configuración antes de generar la historia.</p> : null}
      {error ? <p className="story-alert" role="alert">{error}</p> : null}{notice ? <p className="story-note" role="status">{notice}</p> : null}
      <div className="story-actions"><button className="button button--primary" disabled={disabled} onClick={() => void download()}>Descargar imagen</button><button className="button button--secondary" disabled={disabled} onClick={() => void share()}>Compartir por WhatsApp</button><button className="button button--ghost" onClick={() => void refresh()}>Actualizar agenda</button></div>
      <p className="story-note">Una imagen publicada no se actualiza sola. Si cambia una reserva, descarga y publica una nueva historia. El enlace escrito en la imagen no es un botón interactivo.</p></fieldset>
    </section></div><section className="story-preview"><div><strong>Vista previa</strong><span>Historia vertical · 1080 × 1920</span></div>{data && court && selectedDay ? <canvas ref={canvas} aria-label={`Vista previa: ${court.name}, ${dateLabel(selectedDay.date)}`} /> : <p>Selecciona una sede y fecha para ver la historia.</p>}</section></div>;
}
