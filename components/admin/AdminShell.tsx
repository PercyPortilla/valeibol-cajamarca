import Link from "next/link";
import Image from "next/image";
import type { ReactNode, CSSProperties } from "react";
import { PlatformAdminBrand } from "@/components/brand/PlatformAdminBrand";
import type { AdminContext } from "@/lib/auth/server";
import { AdminNavigation } from "@/components/admin/AdminNavigation";
import { AdminLogoutButton } from "@/components/admin/AdminLogoutButton";
import { isLocalDevAdminUserId } from "@/lib/auth/localDev";
import { themeCssVariables, type SiteTheme } from "@/lib/siteContent";
import { AdminLiveAlerts } from "@/components/admin/AdminLiveAlerts";
import { AdminPanelFrame } from "@/components/admin/AdminPanelFrame";

export function AdminShell({ context, children, theme, unreadNotifications = 0 }: { context: AdminContext; children: ReactNode; theme: SiteTheme; unreadNotifications?: number }) {
  const localMode = isLocalDevAdminUserId(context.userId);
  const isSS = context.businessId === "73426eb7-4a4f-405b-b0bd-be06cd53aa3f";
  const sidebar = <>
    {isSS ? <Link href="/admin" className="ss-business-brand"><Image src="/images/san-sebastian-logo.webp" alt="" width={52} height={52}/><span><strong>San Sebastián</strong><small>Panel de administración</small></span></Link> : <>
      <Link href="/admin" className="brand brand--admin" aria-label="Caxas SportCenter · Administración"><PlatformAdminBrand context="admin" /></Link>
      <span className="admin-sidebar__context">PANEL DE {context.businessName}</span></>}
    <AdminNavigation unreadNotifications={unreadNotifications} role={context.role} simplified={isSS}/>
    <div className="admin-account"><span className="admin-account__avatar" aria-hidden="true">{(context.displayName ?? context.email ?? "A").charAt(0).toUpperCase()}</span><span className="admin-account__meta"><strong>{context.displayName ?? context.email ?? "Usuario administrativo"}</strong><small>{context.roleLabel}</small></span></div>
    <AdminLogoutButton />
    {context.isPlatformAdmin ? <a href="/admin-global" className="admin-exit">Administración principal</a> : context.role !== "staff" ? <Link href="/propietario" className="admin-exit">Panel propietario</Link> : null}
    <Link href={isSS ? "/complejo/polideportivo-san-sebastian" : "/"} className="admin-exit">← Ver sitio público</Link>
  </>;
  const content = <section className="admin-content" id="admin-main" tabIndex={-1}>
    {localMode ? <div className="admin-local-banner" role="status">Modo local de prueba · las acciones se guardan solo mientras este servidor de desarrollo esté activo.</div> : null}
    {context.isPlatformAdmin ? <div className="admin-local-banner admin-supervision-banner" role="status"><span>Supervisión global · estás administrando <strong>{context.businessName}</strong>.</span> <a href="/admin-global">← Volver a la administración principal</a></div> : null}
    {children}
    {!localMode && (!context.isPlatformAdmin || isSS) ? <AdminLiveAlerts key={context.businessId} timezone={context.timezone} /> : null}
  </section>;
  return <main className={isSS ? "admin-shell ss-premium" : "admin-shell"} style={{...themeCssVariables(theme),"--brand-primary":theme.blue,"--brand-primary-hover":theme.blueDark,"--brand-soft":themeCssVariables(theme)["--brand-blue-soft"]} as CSSProperties}>
    <a className="platform-skip-link" href="#admin-main">Saltar al contenido principal</a>
    {isSS ? <AdminPanelFrame sidebar={sidebar} businessName={context.businessName}>{content}</AdminPanelFrame> : <><aside className="admin-sidebar">{sidebar}</aside>{content}</>}
  </main>;
}
