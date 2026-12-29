"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { AdminRole } from "@/lib/auth";
import { Icon } from "@/components/ui/Icon";
import type { IconKey } from "@/lib/icons";

export function AdminNavigation({ unreadNotifications = 0, role, simplified = false }: { unreadNotifications?: number; role?: AdminRole; simplified?: boolean }) {
  const pathname = usePathname();
  const sections: { heading: string; items: { label: string; href: string; icon: IconKey }[] }[] = [
    { heading: "HOY", items: [
      { label: "Resumen", href: "/admin", icon: "dashboard" },
    ] },
    { heading: "OPERACIÓN", items: [
      { label: "Agenda", href: "/admin/disponibilidad", icon: "calendar" },
      { label: "Reservas", href: "/admin/reservas", icon: "reservation" },
      { label: "Caja y cobros", href: "/admin/caja", icon: "wallet" },
      { label: "Clientes", href: "/admin/clientes", icon: "crowd" },
      { label: "Notificaciones", href: "/admin/notificaciones", icon: "bell" },
    ] },
    { heading: "NEGOCIO", items: [
      ...(!simplified && role !== "staff" ? [{ label: "Canchas y horarios", href: "/admin/centro", icon: "court" as IconKey }] : []),
      { label: "Precios", href: "/admin/precios", icon: "price" },
      { label: "Historias", href: "/admin/publicaciones", icon: "design" },
      ...(!simplified && role !== "staff" ? [{ label: "Diseño de página", href: "/admin/disenar", icon: "design" as IconKey }] : []),
    ] },
    { heading: "ANÁLISIS", items: [
      { label: "Rendimiento", href: "/admin/ingresos", icon: "chart" },
    ] },
    { heading: "CUENTA", items: [
      { label: "Configuración", href: "/admin/configuracion", icon: "settings" },
    ] },
  ];
  return (
    <nav aria-label="Navegación administrativa">
      {sections.map(({ heading, items }) => <div className="admin-nav-group" key={heading}>
        <span className="admin-nav-group__title">{heading}</span>
        {items.map(({ label, href, icon }) => {
          const active = href === "/admin" ? pathname === href : pathname.startsWith(href);
          return <Link key={href} href={href}
            className={active ? "admin-nav-item admin-nav-item--active" : "admin-nav-item"}
            aria-current={active ? "page" : undefined}>
            <Icon name={icon} size={18} className="admin-nav-item__icon" />
            <span className="admin-nav-item__label">{label}</span>
            {href === "/admin/notificaciones" && unreadNotifications > 0 ? <span className="admin-nav-item__count" aria-label={`${unreadNotifications} notificaciones sin leer`}>{unreadNotifications > 99 ? "99+" : unreadNotifications}</span> : null}
          </Link>;
        })}
      </div>)}
    </nav>
  );
}
