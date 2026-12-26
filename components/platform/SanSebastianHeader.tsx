"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export function SanSebastianHeader({ businessName, businessSlug, logoUrl }: { businessName: string; businessSlug: string; logoUrl: string }) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLElement>(null);
  const root = `/complejo/${encodeURIComponent(businessSlug)}`;
  const booking = `/reservar?negocio=${encodeURIComponent(businessSlug)}`;
  const items = [{ label: "Campos", href: `${root}#canchas` }, { label: "Horarios", href: booking }, { label: "Ubicación", href: `${root}#contacto` }];

  useEffect(() => {
    if (!open) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    close.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setOpen(false); return; }
      if (event.key !== "Tab" || !drawer.current) return;
      const elements = Array.from(drawer.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled])'));
      if (!elements.length) return;
      if (event.shiftKey && document.activeElement === elements[0]) { event.preventDefault(); elements[elements.length - 1].focus(); }
      else if (!event.shiftKey && document.activeElement === elements[elements.length - 1]) { event.preventDefault(); elements[0].focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = overflow; document.removeEventListener("keydown", onKey); opener.current?.focus(); };
  }, [open]);

  return <>
    <header className="ss-min-header">
      <a className="platform-skip-link" href="#platform-main">Saltar al contenido principal</a>
      <div className="ss-min-header__inner">
        <div className="ss-min-header__left">
          <button ref={opener} className="ss-min-header__menu" type="button" aria-label="Abrir menú" aria-expanded={open} aria-controls="ss-min-drawer" onClick={() => setOpen(true)}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18" /></svg>
          </button>
          <Link href={root} className="ss-min-header__brand" aria-label={`Inicio de ${businessName}`}><Image src={logoUrl} width={36} height={36} alt="" /><span>San Sebastián</span></Link>
        </div>
        <nav className="ss-min-header__links" aria-label="Secciones del complejo">{items.map(item => <Link key={item.label} href={item.href}>{item.label}</Link>)}</nav>
        <Link className="ss-min-header__cta" href={booking}>Reservar ahora <span aria-hidden="true">→</span></Link>
      </div>
    </header>
    {open ? <div className="ss-min-overlay">
      <button className="ss-min-overlay__backdrop" aria-label="Cerrar menú" tabIndex={-1} onClick={() => setOpen(false)} />
      <nav ref={drawer} id="ss-min-drawer" className="ss-min-drawer" role="dialog" aria-modal="true" aria-label="Menú de San Sebastián">
        <div className="ss-min-drawer__head"><strong>San Sebastián</strong><button ref={close} type="button" aria-label="Cerrar menú" onClick={() => setOpen(false)}>×</button></div>
        {items.map(item => <Link key={item.label} href={item.href} onClick={() => setOpen(false)}>{item.label}<span aria-hidden="true">›</span></Link>)}
        <Link className="ss-min-drawer__cta" href={booking} onClick={() => setOpen(false)}>Reservar ahora <span aria-hidden="true">→</span></Link>
        <Link className="ss-min-drawer__back" href="/" onClick={() => setOpen(false)}>← Volver a Caxas Sport</Link>
      </nav>
    </div> : null}
  </>;
}
