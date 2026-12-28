"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { businessConfig } from "@/config/business";

export function Header({ logoUrl, showGallery = true, showServices = true }: { logoUrl?: string | null; showGallery?: boolean; showServices?: boolean } = {}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    drawer.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setOpen(false); return; }
      if (event.key !== "Tab" || !drawer.current) return;
      const items = Array.from(drawer.current.querySelectorAll<HTMLElement>("a[href],button:not([disabled])"));
      if (!items.length) return;
      if (event.shiftKey && document.activeElement === items[0]) { event.preventDefault(); items[items.length - 1].focus(); }
      else if (!event.shiftKey && document.activeElement === items[items.length - 1]) { event.preventDefault(); items[0].focus(); }
    };
    document.addEventListener("keydown", keydown);
    return () => { document.body.style.overflow = previous; document.removeEventListener("keydown", keydown); trigger.current?.focus(); };
  }, [open]);
  const links = [
    { href: "#inicio", label: "Inicio" },
    { href: "#disponibilidad", label: "Horarios" },
    ...(showServices ? [{ href: "#servicios", label: "Servicios" }] : []),
    ...(showGallery ? [{ href: "#galeria", label: "Galería" }] : []),
    { href: "#precios", label: "Tarifas" },
    { href: "#ubicacion", label: "Ubicación" },
  ];
  return <>
    <header className="valeibol-header">
      <a className="platform-skip-link" href="#valeibol-main">Saltar al contenido principal</a>
      <div className="shell valeibol-header__row">
        <button ref={trigger} className="valeibol-header__menu" type="button" aria-label="Abrir menú" aria-expanded={open} aria-controls="valeibol-drawer" onClick={() => setOpen(true)}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18" /></svg>
        </button>
        <Link href="#inicio" className="valeibol-header__brand" aria-label={`${businessConfig.name}, inicio`}><BrandLogo logoUrl={logoUrl} name={businessConfig.name} /></Link>
        <nav className="valeibol-header__nav" aria-label="Navegación principal">{links.map((link) => <a key={link.href} href={link.href}>{link.label}</a>)}</nav>
        <a className="valeibol-header__cta" href="#disponibilidad">Ver horarios <span aria-hidden="true">→</span></a>
      </div>
    </header>
    {open ? <div className="valeibol-drawer-layer">
      <button className="valeibol-drawer-backdrop" type="button" aria-label="Cerrar menú" tabIndex={-1} onClick={() => setOpen(false)} />
      <nav ref={drawer} className="valeibol-drawer" id="valeibol-drawer" role="dialog" aria-modal="true" aria-label="Menú de Valeibol">
        <div className="valeibol-drawer__head"><BrandLogo logoUrl={logoUrl} name={businessConfig.name} /><button type="button" aria-label="Cerrar menú" onClick={() => setOpen(false)}>×</button></div>
        {links.map((link) => <a key={link.href} href={link.href} onClick={() => setOpen(false)}>{link.label}<span aria-hidden="true">→</span></a>)}
        <Link href="/" onClick={() => setOpen(false)}>← Volver a Caxas Sport</Link>
      </nav>
    </div> : null}
  </>;
}
