"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Image from "next/image";

export const SOUND_KEY = "caxas-admin-sound";
export const THEME_KEY = "caxas-admin-theme";
export const PREFERENCES_EVENT = "caxas:preferences";
export function AdminPanelFrame({ sidebar, children, businessName }: { sidebar: ReactNode; children: ReactNode; businessName: string }) {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState("light");
  const path = usePathname();
  const menu = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const sync = () => setTheme(localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light");
    sync(); window.addEventListener(PREFERENCES_EVENT, sync); window.addEventListener("storage", sync);
    return () => { window.removeEventListener(PREFERENCES_EVENT, sync); window.removeEventListener("storage", sync); };
  }, []);
  const dismiss = () => { setOpen(false); menu.current?.focus(); };
  useEffect(() => {
    if (!open) return;
    close.current?.focus();
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); menu.current?.focus(); } };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [open]);
  return <div className="ss-panel-frame" data-theme={theme} data-path={path}>
    <header className="ss-mobile-bar"><button ref={menu} type="button" aria-label="Abrir menú" aria-expanded={open} aria-controls="ss-admin-drawer" onClick={() => setOpen(!open)}>☰</button><Image src="/images/san-sebastian-logo.webp" alt="" width={36} height={36}/><strong>{businessName}</strong></header>
    {open && <button className="ss-drawer-backdrop" aria-label="Cerrar menú" onClick={dismiss}/>}
    <aside id="ss-admin-drawer" className={open ? "admin-sidebar ss-drawer is-open" : "admin-sidebar ss-drawer"} onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); }}>
      <button ref={close} className="ss-drawer-close" type="button" aria-label="Cerrar menú" onClick={dismiss}>×</button>
      {sidebar}
    </aside>
    {children}
  </div>;
}
