"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPublicBrowserSupabaseClient } from "@/lib/data/supabase/browser";

type Alert = { id: string; court: string; customer: string; sport: string | null; net: number | null; start: string | null };

export function AdminLiveAlerts({ timezone }: { timezone: string }) {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [silenced, setSilenced] = useState<string[]>([]);
  const [audioError, setAudioError] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const knownIds = useRef(new Set<string>());
  const unsilenced = alerts.filter((item) => !silenced.includes(item.id));

  async function enableAlerts() {
    const player = audio.current;
    if (!player) return;
    try {
      player.volume = 1;
      await player.play();
      if (!unsilenced.length) { player.pause(); player.currentTime = 0; }
      setSoundEnabled(true);
      setAudioError(false);
      if ("Notification" in window && Notification.permission === "default") void Notification.requestPermission();
    } catch { setAudioError(true); setSoundEnabled(false); }
  }

  function silenceCurrent() {
    audio.current?.pause();
    if (audio.current) audio.current.currentTime = 0;
    setSilenced((current) => [...new Set([...current, ...alerts.map((item) => item.id)])]);
  }

  useEffect(() => {
    const player = audio.current;
    if (!player) return;
    if (soundEnabled && unsilenced.length) void player.play().catch(() => { setAudioError(true); setSoundEnabled(false); });
    else { player.pause(); player.currentTime = 0; }
  }, [soundEnabled, unsilenced.length]);

  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const client = createPublicBrowserSupabaseClient();
        const result = await client.rpc("get_admin_notifications_page", { p_limit: 100 });
        if (result.error || !active) return;
        const unread = (result.data ?? []).filter((item) => item.event_type === "reservation_requested" && !item.read_at);
        const ids = unread.map((item) => item.notification_id);
        const [names, details] = ids.length ? await Promise.all([
          client.rpc("get_admin_notification_customers", { p_notification_ids: ids }),
          client.rpc("get_admin_notification_reservation_details", { p_notification_ids: ids }),
        ]) : [null, null];
        if (!active) return;
        const customerNames = new Map((names?.data ?? []).map((item) => [item.notification_id, item.customer_name]));
        const extra = new Map((details?.data ?? []).map((item) => [item.notification_id, item]));
        const next = unread.map((item) => ({ id: item.notification_id, court: item.court_name ?? "Cancha", customer: customerNames.get(item.notification_id) || "Cliente", sport: extra.get(item.notification_id)?.sport ?? null, net: extra.get(item.notification_id)?.net_height_cm ?? null, start: item.start_at }));
        const newAlert = next.find((item) => !knownIds.current.has(item.id));
        if (newAlert && "Notification" in window && Notification.permission === "granted") {
          new Notification("Nueva solicitud de reserva", { body: `${newAlert.customer} · ${newAlert.court}`, tag: newAlert.id });
        }
        knownIds.current = new Set(next.map((item) => item.id));
        setAlerts(next);
        setSilenced((current) => current.filter((id) => next.some((item) => item.id === id)));
      } catch { /* Conserva los avisos actuales si falla la conexión. */ }
    }
    void refresh();
    const timer = window.setInterval(refresh, 15000);
    const onRead = () => { void refresh(); };
    window.addEventListener("caxas:notifications-read", onRead);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("caxas:notifications-read", onRead); };
  }, []);

  const current = unsilenced[0] ?? alerts[0];
  return <aside className={current ? "admin-live-alert admin-live-alert--active" : "admin-live-alert"} aria-label="Alertas de reservas">
    <audio ref={audio} src="/notification-admin.mp3" preload="auto" loop />
    {current ? <div role="status" aria-live="polite">
      <span className="admin-live-alert__tag">● SOLICITUD NUEVA {alerts.length > 1 ? `· ${alerts.length} SIN LEER` : ""}</span>
      <strong>{current.customer}</strong>
      <p>{current.court}{current.sport ? ` · ${current.sport === "voley" ? "Vóley" : current.sport}` : ""}{current.net ? ` · Malla ${current.net} cm` : ""}</p>
      {current.start ? <p>{new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeStyle: "short", timeZone: timezone }).format(new Date(current.start))}</p> : null}
      <div className="admin-live-alert__actions"><Link href="/admin/notificaciones" onClick={silenceCurrent}>Revisar solicitud →</Link><button type="button" onClick={silenceCurrent}>Silenciar</button></div>
    </div> : null}
    {!soundEnabled ? <button type="button" onClick={enableAlerts}>{audioError ? "No se pudo reproducir; activar sonido" : "Activar sonido y avisos"}</button> : <small>Sonido activado · panel abierto</small>}
  </aside>;
}
