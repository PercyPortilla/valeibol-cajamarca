"use client";

import { usePathname } from "next/navigation";
import Image from "next/image";

type LoadingContext = "auto" | "platform" | "tenant" | "admin";

export function RouteLoading({ context = "auto" }: { context?: LoadingContext }) {
  const pathname = usePathname();
  const variant = context !== "auto" ? context
    : pathname?.startsWith("/complejo/") ? "tenant"
      : pathname?.startsWith("/admin") ? "admin" : "platform";
  const label = variant === "tenant" ? "Preparando el complejo deportivo"
    : variant === "admin" ? "Preparando el espacio de administración"
      : "Preparando tu experiencia deportiva";

  return (
    <main className={`caxas-route-loading caxas-route-loading--${variant}`} aria-label={label} role="status" aria-live="polite" aria-busy="true">
      <div className="caxas-route-loading__shell">
        <div className="caxas-loading-mark"><span className="caxas-loading-mark__ring" aria-hidden="true" /><Image src="/images/caxas-chrome-violet-wordmark-transparent.webp" alt="Caxas" width={2007} height={298} className="caxas-loading-mark__logo" /></div>
        <p className="caxas-loading-caption">{label}…</p>
      </div>
    </main>
  );
}
