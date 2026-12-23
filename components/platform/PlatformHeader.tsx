"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { platformConfig } from "@/config/platform";
import { CaxasChromeBrand } from "@/components/brand/CaxasChromeBrand";

export function PlatformHeader({ premium = false }: { premium?: boolean }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    if (!premium) return;
    const syncHeader = () => setCompact(window.scrollY > 28);
    syncHeader();
    window.addEventListener("scroll", syncHeader, { passive: true });
    return () => window.removeEventListener("scroll", syncHeader);
  }, [premium]);

  useEffect(() => {
    const closeWithEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", closeWithEscape);
    return () => window.removeEventListener("keydown", closeWithEscape);
  }, []);

  // A mobile menu must never follow the visitor through the page or cover the content.
  useEffect(() => {
    if (!menuOpen) return;
    const closeOnScroll = () => setMenuOpen(false);
    window.addEventListener("scroll", closeOnScroll, { passive: true, once: true });
    return () => window.removeEventListener("scroll", closeOnScroll);
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className={`${premium ? "platform-header platform-header--premium" : "platform-header"}${compact ? " is-compact" : ""}${menuOpen ? " is-menu-open" : ""}`}>
      <a className="platform-skip-link" href="#platform-main">Saltar al contenido principal</a>
      <div className="shell platform-header__inner">
        <Link className="platform-brand" href="/" aria-label={`Ir al inicio de ${platformConfig.name}`}>
          {premium ? (
            <CaxasChromeBrand />
          ) : (
            <>
              <span className="platform-brand__mark" aria-hidden="true"><i>C</i></span>
              <span><strong>{platformConfig.name}</strong><small>Plataforma deportiva · Cajamarca</small></span>
            </>
          )}
        </Link>
        {premium ? <button className="platform-nav-toggle" type="button" aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"} aria-expanded={menuOpen} aria-controls="platform-nav" onClick={() => setMenuOpen((open) => !open)}>
          <span /><span /><span />
        </button> : null}
        <nav id="platform-nav" className="platform-nav" aria-label="Navegación de la plataforma deportiva">
          <Link href="/buscar" onClick={closeMenu}>{premium ? "Explorar" : "Buscar"}</Link>
          <Link href="/#deportes" onClick={closeMenu}>Deportes</Link>
          <Link href="/#complejos" onClick={closeMenu}>Complejos</Link>
          <Link className={premium ? "platform-nav__primary" : undefined} href="/buscar" onClick={closeMenu}><span className="platform-nav__primary-icon" aria-hidden="true">⌕</span> Encontrar cancha <span aria-hidden="true">→</span></Link>
        </nav>
      </div>
    </header>
  );
}
