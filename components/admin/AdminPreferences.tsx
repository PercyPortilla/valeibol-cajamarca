"use client";
import { useEffect, useState } from "react";
import { SOUND_KEY, THEME_KEY, PREFERENCES_EVENT } from "./AdminPanelFrame";
export function AdminPreferences() {
  const [sound, setSound] = useState(true);
  const [theme, setTheme] = useState("light");
  const [test, setTest] = useState("");
  useEffect(() => { setSound(localStorage.getItem(SOUND_KEY) !== "off"); setTheme(localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light"); }, []);
  function save(key: string, value: string) { localStorage.setItem(key, value); window.dispatchEvent(new Event(PREFERENCES_EVENT)); }
  return <div className="ss-preferences">
    <section className="card"><h2>Notificaciones</h2><p>Las solicitudes nuevas generan un aviso visual y sonoro mientras el panel está abierto.</p><label className="ss-preference-row"><span><strong>Sonido de reservas</strong><small>Activado de forma predeterminada</small></span><input type="checkbox" checked={sound} onChange={e => { setSound(e.target.checked); save(SOUND_KEY, e.target.checked ? "on" : "off"); }}/></label><button type="button" className="button button--secondary" onClick={async () => { try { const audio = new Audio("/notification-admin.mp3"); await audio.play(); setTest("Sonido de prueba reproducido."); } catch { setTest("El navegador bloqueó la reproducción."); } }}>Probar sonido</button><p role="status">{test}</p></section>
    <section className="card"><h2>Apariencia</h2><p>Elige el tema del panel en este dispositivo.</p><div className="ss-theme-options">{["light", "dark"].map(t => <button key={t} className="ss-theme-option" aria-pressed={theme === t} onClick={() => {setTheme(t); save(THEME_KEY,t);}}><span className={t === "dark" ? "ss-theme-sample is-dark" : "ss-theme-sample"}/><strong>{t === "dark" ? "Oscuro" : "Claro"}</strong></button>)}</div></section>
  </div>;
}
