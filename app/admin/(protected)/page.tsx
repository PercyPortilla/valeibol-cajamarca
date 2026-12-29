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
  const monthFrom = `${today.slice(0, 7)}-01`;
  let metrics = null;
  let setup = null;
  let todayEntries: TodayEntry[] = [];
  try {
    metrics = await createPhase7Repository({ local: isLocalDevAdminUserId(context.userId) }).getOperationalMetrics(monthFrom, today);
  } catch {
    // La navegación operativa permanece disponible si la consulta de métricas falla.
  }
  if (!isLocalDevAdminUserId(context.userId) && context.role !== "staff") {
    try { setup = await getAdminBusinessStructure(); } catch { /* El panel conserva accesos seguros sin esta RPC. */ }
  }
  try {
    const schedule = await createAdminOperationsRepository({ local: isLocalDevAdminUserId(context.userId) }).getSchedule(today, today, context.timezone);
    todayEntries = schedule.courts.flatMap((court) => (court.days[0]?.entries ?? []).map((entry) => ({ courtName: court.courtName, entry })))
      .filter(({ entry }) => entry.entryKind === "block" ? entry.status === "active" : entry.status === "pending" || entry.status === "confirmed")
      .sort((left, right) => left.entry.startAt.localeCompare(right.entry.startAt));
  } catch {
    // El resumen conserva sus accesos incluso si la agenda no está disponible.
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
          <Card className="admin-status-card"><span className="metric-label">Horas reservadas · mes</span><strong>{metrics.reservedHours.toFixed(1)} h</strong><small>Confirmadas y completadas.</small></Card>
          <Card className="admin-status-card"><span className="metric-label">Ocupación · mes</span><strong>{metrics.occupancyPercent.toFixed(1)}%</strong><small>Sobre la capacidad configurada.</small></Card>
          <Card className="admin-status-card"><span className="metric-label">Valor de reservas · mes</span><strong>{formatMoney(metrics.confirmedValue + metrics.completedValue, metrics.currency)}</strong><small>No equivale a dinero cobrado.</small></Card>
        </div>
      ) : (
        <Card className="admin-status-card"><span className="metric-label">Resumen</span><strong>No disponible</strong><small>No pudimos cargar las métricas operativas en este momento.</small></Card>
      )}

      <div className="admin-dashboard-actions phase7-dashboard-actions admin-next-actions">
        <Card className="admin-board admin-readonly-callout"><div><Badge tone="success">CAJA</Badge><h2>Registra los cobros</h2><p>Consulta saldos y registra adelantos o pagos.</p></div><Link className="button button--primary" href="/admin/caja">Ir a caja</Link></Card>
        <Card className="admin-board admin-readonly-callout"><div><Badge tone="info">CLIENTES</Badge><h2>Revisa el historial</h2><p>Encuentra clientes, sus reservas y su actividad real.</p></div><Link className="button button--secondary" href="/admin/clientes">Ver clientes</Link></Card>
        <Card className="admin-board admin-readonly-callout"><div><Badge tone="info">NEGOCIO</Badge><h2>Actualiza tarifas</h2><p>{canPerformPhase7Operation(context.role, "manage_pricing") ? "Programa precios vigentes para cada cancha." : "Consulta las tarifas vigentes de tus canchas."}</p></div><Link className="button button--secondary" href="/admin/precios">Administrar precios</Link></Card>
        <Card className="admin-board admin-readonly-callout"><div><Badge tone="info">RENDIMIENTO</Badge><h2>Entiende tu ocupación</h2><p>Revisa reservas, horas y valor operativo por periodo.</p></div><Link className="button button--secondary" href="/admin/ingresos">Ver rendimiento</Link></Card>
      </div>
    </>
  );
}
