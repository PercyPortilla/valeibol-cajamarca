import Link from "next/link";
import { Badge } from "../../../components/ui/Badge.tsx";
import { Card } from "../../../components/ui/Card.tsx";
import { requireAdminContext } from "../../../lib/auth/server.ts";
import { isLocalDevAdminUserId } from "../../../lib/auth/localDev.ts";
import { canPerformPhase7Operation } from "../../../lib/admin/phase7.ts";
import { businessTodayDateKey } from "../../../lib/availability.ts";
import { formatMoney } from "../../../lib/admin/reservations.ts";
import { createPhase7Repository } from "../../../lib/data/phase7Service.ts";
import { getAdminBusinessStructure } from "../../../lib/data/inventoryService.ts";
import { createAdminOperationsRepository } from "../../../lib/data/adminOperationsService.ts";
import type { AdminScheduleEntry } from "../../../lib/admin/schedule.ts";

type TodayEntry = { courtName: string; entry: AdminScheduleEntry };

function timeInBusiness(iso: string, timezone: string) {
  return new Intl.DateTimeFormat("es-PE", { timeZone: timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));
}

export default async function AdminDashboardPage() {
  const context = await requireAdminContext();
  const today = businessTodayDateKey(new Date(), context.timezone);
  const local = isLocalDevAdminUserId(context.userId);
  const [metricsResult,setupResult,scheduleResult] = await Promise.allSettled([
    createPhase7Repository({ local }).getOperationalMetrics(today, today),
    !local && context.role !== "staff" ? getAdminBusinessStructure() : Promise.resolve(null),
    createAdminOperationsRepository({ local }).getSchedule(today, today, context.timezone),
  ]);
  const metrics = metricsResult.status === "fulfilled" ? metricsResult.value : null;
  const setup = setupResult.status === "fulfilled" ? setupResult.value : null;
  let todayEntries: TodayEntry[] = [];
  if (scheduleResult.status === "fulfilled") {
    const schedule = scheduleResult.value;
    todayEntries = schedule.courts.flatMap((court) => (court.days[0]?.entries ?? []).map((entry) => ({ courtName: court.courtName, entry })))
      .filter(({ entry }) => entry.entryKind === "block" ? entry.status === "active" : entry.status === "pending" || entry.status === "confirmed")
      .sort((left, right) => left.entry.startAt.localeCompare(right.entry.startAt));
  }
  const pendingToday = todayEntries.filter(({ entry }) => entry.entryKind === "reservation" && entry.status === "pending").length;
  const schedulePreview = todayEntries.slice(0, 5);

  return (
    <>
      <header className="admin-topbar">
        <div>
          <span className="eyebrow">CENTRO DE CONTROL / {context.businessName}</span>
          <h1>Tu operación, bajo control.</h1>
          <p className="admin-subtitle">Agenda, reservas y acciones importantes del día en un solo lugar.</p>
        </div>
        <Badge tone="success">{context.roleLabel}</Badge>
      </header>

      <section className="admin-command" aria-label="Operación de hoy">
        <div className="admin-command__intro">
          <span className="eyebrow">OPERACIÓN DE HOY</span><h2>Agenda de {context.businessName}</h2>
          <p>{pendingToday ? `Tienes ${pendingToday} solicitud${pendingToday === 1 ? "" : "es"} pendiente${pendingToday === 1 ? "" : "s"} por revisar.` : "No tienes solicitudes pendientes por revisar."}</p>
          <div className="admin-command__actions">
            <Link className="button button--primary" href={`/admin/disponibilidad?day=${today}`}>Abrir agenda de hoy <span>→</span></Link>
            <Link className="button button--secondary" href="/admin/reservas">Nueva / gestionar reserva</Link>
          </div>
        </div>
        <div className="admin-command__agenda">
          <div className="admin-command__agenda-heading"><span>HOY</span><Link href={`/admin/disponibilidad?day=${today}`}>Ver agenda completa →</Link></div>
          {schedulePreview.length ? <div className="admin-command__agenda-list">{schedulePreview.map(({ courtName, entry }) => (
            <div key={`${courtName}-${entry.id}`}>
              <time>{timeInBusiness(entry.startAt, context.timezone)}</time>
              <span><strong>{courtName}</strong><small>{entry.entryKind === "block" ? "Horario bloqueado" : entry.customerName ?? "Reserva sin nombre"}</small></span>
              <b className={entry.entryKind === "block" ? "is-blocked" : entry.status === "pending" ? "is-pending" : "is-confirmed"}>{entry.entryKind === "block" ? "Bloqueo" : entry.status === "pending" ? "Pendiente" : "Confirmada"}</b>
            </div>
          ))}</div> : <div className="admin-command__empty"><strong>La agenda está despejada.</strong><span>Crea una reserva manual o revisa los horarios publicados.</span></div>}
        </div>
      </section>
      {setup?.configurationStatus === "provisional" && context.role !== "staff" && context.businessId !== "73426eb7-4a4f-405b-b0bd-be06cd53aa3f" ? (
        <section className="admin-readiness-banner" aria-label="Configuración pendiente">
          <div><strong>Tu negocio todavía está en preparación.</strong><p>Para hacerlo visible debes tener una sede activa, una cancha con horarios y ambas tarifas vigentes. Todo se completa desde el Centro de gestión.</p></div>
          <Link className="button button--primary" href="/admin/centro">Completar configuración ↗</Link>
        </section>
      ) : null}

      {metrics ? (
        <div className="admin-status-grid phase7-summary-grid admin-kpi-grid">
          <Card className="admin-status-card"><span className="metric-label">Solicitudes pendientes</span><strong>{metrics.pendingCount}</strong><small>Requieren una decisión.</small></Card>
          <Card className="admin-status-card"><span className="metric-label">Horas reservadas · hoy</span><strong>{metrics.reservedHours.toFixed(1)} h</strong><small>Confirmadas y completadas.</small></Card>
          <Card className="admin-status-card"><span className="metric-label">Ocupación · hoy</span><strong>{metrics.occupancyPercent.toFixed(1)}%</strong><small>Sobre la capacidad configurada.</small></Card>
          <Card className="admin-status-card"><span className="metric-label">Valor de reservas · hoy</span><strong>{formatMoney(metrics.confirmedValue + metrics.completedValue, metrics.currency)}</strong><small>No equivale a dinero cobrado.</small></Card>
        </div>
      ) : (
        <Card className="admin-status-card"><span className="metric-label">Resumen</span><strong>No disponible</strong><small>No pudimos cargar las métricas operativas en este momento.</small></Card>
      )}

      {metrics ? <section className="ss-performance-grid" aria-label="Estadísticas del día">
        <Card><h2>Reservas de hoy</h2><strong>{metrics.reservationCount} solicitudes y reservas</strong>
        {[["Pendientes", metrics.pendingCount, "#d49a35"], ["Confirmadas", metrics.confirmedCount, "#84b83e"], ["Completadas", metrics.completedCount, "#329b79"], ["Canceladas", metrics.cancelledCount, "#c66c70"]].map(([label,value,color]) => <div className="ss-stat-row" key={label}><span>{label}</span><strong>{value}</strong><div className="ss-stat-track"><i style={{width: `${Number(value) / Math.max(1, metrics.reservationCount) * 100}%`, background: String(color)}}/></div></div>)}</Card>
        <Card><h2>Ocupación de hoy</h2><div className="ss-occupancy-ring" style={{background: `conic-gradient(#93c348 ${Math.min(100, Math.max(0, metrics.occupancyPercent))}%, #a3b7a24d 0)`}}><span>{metrics.occupancyPercent.toFixed(1)}%</span></div><div className="ss-stat-row"><span>Capacidad abierta</span><strong>{metrics.openCapacityHours.toFixed(1)} h</strong></div><div className="ss-stat-row"><span>Agenda ocupada</span><strong>{metrics.agendaOccupiedHours.toFixed(1)} h</strong></div></Card>
      </section> : null}
      <div className="admin-dashboard-actions phase7-dashboard-actions admin-next-actions">
        <Card className="admin-board admin-readonly-callout"><div><Badge tone="success">CAJA</Badge><h2>Registra los cobros</h2><p>Consulta saldos y registra adelantos o pagos.</p></div><Link className="button button--primary" href="/admin/caja">Ir a caja</Link></Card>
        <Card className="admin-board admin-readonly-callout"><div><Badge tone="info">CLIENTES</Badge><h2>Revisa el historial</h2><p>Encuentra clientes, sus reservas y su actividad real.</p></div><Link className="button button--secondary" href="/admin/clientes">Ver clientes</Link></Card>
        <Card className="admin-board admin-readonly-callout"><div><Badge tone="info">NEGOCIO</Badge><h2>Actualiza tarifas</h2><p>{canPerformPhase7Operation(context.role, "manage_pricing") ? "Programa precios vigentes para cada cancha." : "Consulta las tarifas vigentes de tus canchas."}</p></div><Link className="button button--secondary" href="/admin/precios">Administrar precios</Link></Card>
        <Card className="admin-board admin-readonly-callout"><div><Badge tone="info">RENDIMIENTO</Badge><h2>Entiende tu ocupación</h2><p>Revisa reservas, horas y valor operativo por periodo.</p></div><Link className="button button--secondary" href="/admin/ingresos">Ver rendimiento</Link></Card>
      </div>
    </>
  );
}
