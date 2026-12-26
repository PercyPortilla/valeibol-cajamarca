"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const links = [
  { label: "Explorar", href: "/buscar" },
  { label: "Deportes", href: "/#deportes" },
  { label: "Complejos", href: "/#complejos" },
];

export function PlatformHeader({ premium: _premium = false }: { premium?: boolean }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setMenuOpen(false); return; }
      if (event.key !== "Tab" || !drawerRef.current) return;
      const focusable = Array.from(drawerRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      menuButtonRef.current?.focus();
    };
  }, [menuOpen]);

  return (
    <>
      <header className="caxas-header" style={{ height: "56px", width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 16px", overflow: "hidden", position: "sticky", top: 0, zIndex: 40, backgroundColor: "rgba(13, 11, 20, 0.95)", borderBottom: "1px solid rgba(255,255,255,0.1)", boxSizing: "border-box" }}>
        <a className="skip-link" href="#platform-main">Saltar al contenido principal</a>
        <div className="header-row" style={{ display: "grid", gridTemplateColumns: "44px minmax(0,1fr) 44px", alignItems: "center", width: "100%", height: "100%", padding: 0 }}>
          <button ref={menuButtonRef} className="icon-button" type="button" aria-label="Abrir menú" aria-expanded={menuOpen} aria-controls="caxas-drawer" onClick={() => setMenuOpen(true)} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 44, height: 44, padding: 0, border: 0, background: "transparent", color: "#fff", cursor: "pointer" }}>
            <svg viewBox="0 0 24 24" aria-hidden="true" style={{ width: 20, height: 20, display: "block", fill: "none", stroke: "#fff", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" }}><path d="M3 6h18M3 12h18M3 18h18" /></svg>
          </button>
          <Link className="brand" href="/" aria-label="Caxas SportCenter: ir al inicio" style={{ display: "flex", alignItems: "center", justifyContent: "center", minWidth: 0 }}>
            <Image src="/images/caxas-chrome-violet-wordmark-transparent.webp" alt="CAXAS" width={2007} height={298} priority style={{ height: "28px", maxHeight: "28px", width: "auto", maxWidth: "100%", objectFit: "contain", display: "block" }} />
          </Link>
          <Link className="icon-button" href="/#buscar-canchas" aria-label="Ir al buscador de canchas" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 44, height: 44, padding: 0, border: 0, background: "transparent", color: "#fff" }}>
            <svg viewBox="0 0 24 24" aria-hidden="true" style={{ width: 20, height: 20, display: "block", fill: "none", stroke: "#fff", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" }}><circle cx="10.75" cy="10.75" r="6.75" /><path d="m16 16 4.25 4.25" /></svg>
          </Link>
        </div>
      </header>
      {menuOpen && (
        <div className="drawer-layer">
          <button className="drawer-backdrop" type="button" aria-label="Cerrar menú" tabIndex={-1} onClick={() => setMenuOpen(false)} />
          <nav ref={drawerRef} id="caxas-drawer" className="drawer" aria-label="Navegación principal" aria-modal="true" role="dialog">
            <div className="drawer-header">
              <Image src="/images/caxas-chrome-violet-wordmark-transparent.webp" alt="CAXAS" width={2007} height={298} />
              <button ref={closeButtonRef} className="icon-button" type="button" aria-label="Cerrar menú" onClick={() => setMenuOpen(false)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg>
              </button>
            </div>
            <div className="drawer-links">
              {links.map((link) => <Link key={link.href} href={link.href} onClick={() => setMenuOpen(false)}><span>{link.label}</span><span className="arrow" aria-hidden="true">›</span></Link>)}
            </div>
            <Link className="drawer-cta" href="/buscar" onClick={() => setMenuOpen(false)}>Encontrar cancha <span aria-hidden="true">→</span></Link>
          </nav>
        </div>
      )}
      <style jsx>{`
        .caxas-header { position: sticky; top: 0; z-index: 1000; height: 56px; width: 100%; border-bottom: 1px solid rgba(255,255,255,.1); background: rgba(14,12,19,.96); }
        .header-row { display: grid; grid-template-columns: 44px minmax(0,1fr) 44px; align-items: center; height: 100%; padding: 0 12px; }
        .icon-button { display: inline-flex; align-items: center; justify-content: center; width: 44px; height: 44px; padding: 0; border: 0; background: transparent; color: #fff; cursor: pointer; }
        .icon-button svg { width: 23px; height: 23px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
        .brand { display: flex; align-items: center; justify-content: center; min-width: 0; }
        .brand :global(img) { display: block; width: 116px; max-width: 100%; height: auto; }
        .skip-link { position: absolute; left: 12px; top: -100px; z-index: 2; padding: 10px; background: #fff; color: #111; }
        .skip-link:focus { top: 60px; }
        .drawer-layer { position: fixed; inset: 0; z-index: 1100; }
        .drawer-backdrop { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; background: rgba(0,0,0,.72); }
        .drawer { position: absolute; inset: 0 auto 0 0; width: 85%; max-width: 320px; overflow-y: auto; padding: 0 20px 24px; background: #121016; color: #fff; animation: drawer-in 180ms ease-out; }
        .drawer-header { display: flex; align-items: center; justify-content: space-between; height: 56px; border-bottom: 1px solid rgba(255,255,255,.1); }
        .drawer-header :global(img) { width: 105px; height: auto; }
        .drawer-links { margin-top: 12px; }
        .drawer-links :global(a) { display: flex; align-items: center; justify-content: space-between; min-height: 56px; border-bottom: 1px solid rgba(255,255,255,.1); color: #fff; font-size: 16px; font-weight: 600; text-decoration: none; }
        .arrow { font-size: 26px; font-weight: 400; }
        :global(a.drawer-cta) { display: flex; align-items: center; justify-content: space-between; min-height: 48px; margin-top: 24px; padding: 0 16px; background: #c8a3ee; color: #18101f; font-weight: 700; text-decoration: none; }
        .icon-button:focus-visible, .drawer-links :global(a:focus-visible), :global(a.drawer-cta:focus-visible), .brand:focus-visible { outline: 2px solid #d9b8ff; outline-offset: 3px; }
        @keyframes drawer-in { from { transform: translateX(-100%); } to { transform: translateX(0); } }
        @media (prefers-reduced-motion: reduce) { .drawer { animation: none; } }
      `}</style>
    </>
  );
}
