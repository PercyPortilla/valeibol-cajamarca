import { createServerSupabaseClient } from "@/lib/data/supabase/server";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/States";
import { requireAdminContext } from "@/lib/auth/server";
import { isLocalDevAdminUserId } from "@/lib/auth/localDev";
import { METRIC_DEFINITIONS } from "@/lib/admin/phase7";
import { formatMoney } from "@/lib/admin/reservations";
import { businessTodayDateKey, startOfWeekMonday } from "@/lib/availability";
import { createPhase7Repository } from "@/lib/data/phase7Service";
import { Phase7RepositoryError } from "@/lib/data/repositories/phase7Repository";

function validDate(value: string | undefined) { return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null; }
function monthStart(today: string) { return `${today.slice(0, 7)}-01`; }

export default async function AdminIncomePage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const context = await requireAdminContext();
  const params = await searchParams;
  const today = businessTodayDateKey(new Date(), context.timezone);
  const from = validDate(params.from) ?? monthStart(today);
  const to = validDate(params.to) ?? today;

  try {
    const local = isLocalDevAdminUserId(context.userId);
    const [metrics,cash] = await Promise.all([
      createPhase7Repository({ local }).getOperationalMetrics(from, to),
      local ? Promise.resolve(null) : createServerSupabaseClient().then(client=>client.rpc("get_admin_cash_period",{p_from:from,p_to:to})),
    ]);
    const cashRows = cash?.error ? null : cash?.data;
    const cashDay = cashRows?.reduce((total,row)=>({total_collected:total.total_collected+Number(row.total_collected),cash_total:total.cash_total+Number(row.cash_total),yape_total:total.yape_total+Number(row.yape_total),plin_total:total.plin_total+Number(row.plin_total)}),{total_collected:0,cash_total:0,yape_total:0,plin_total:0});
    const states = [{label:"Confirmadas",value:metrics.confirmedCount,color:"#80b83a"},{label:"Completadas",value:metrics.completedCount,color:"#327d64"},{label:"Pendientes",value:metrics.pendingCount,color:"#e4a94d"},{label:"Canceladas",value:metrics.cancelledCount,color:"#c66c70"}];
    const total = Math.max(1, metrics.reservationCount);
    return (
      <>
        <header className="admin-topbar">
          <div>
            <span className="eyebrow">ANÁLISIS DEL NEGOCIO</span>
            <h1>Rendimiento</h1>
            <p className="admin-subtitle">Ocupación, actividad de reservas y cobros registrados en caja.</p>
          </div>
          <Badge tone="info">Periodo seleccionado</Badge>
        </header>

        <nav className="ss-period-presets" aria-label="Periodos de análisis">
          {[["Día",today],["Semana",startOfWeekMonday(today)],["Mes",monthStart(today)]].map(([label,start]) => <a key={label} className={from === start && to === today ? "is-current" : ""} href={`?from=${start}&to=${today}`}>{label}</a>)}
        </nav>
        <form className="phase7-period-filter" method="get">
          <label className="field"><span className="field__label">Desde</span><input className="field__control" type="date" name="from" defaultValue={from} /></label>
          <label className="field"><span className="field__label">Hasta</span><input className="field__control" type="date" name="to" defaultValue={to} /></label>
          <button className="button button--secondary" type="submit">Aplicar periodo</button>
          {context.role === "owner" || context.role === "admin" ? (
            <a className="button button--ghost" href={`/api/admin/export.xlsx?from=${from}&to=${to}`}>Exportar Excel</a>
          ) : null}
          <span>{metrics.timezone}</span>
        </form>

        <div className="phase7-metric-grid">
          <Card><span className="metric-label">Valor confirmado/programado</span><strong>{formatMoney(metrics.confirmedValue, metrics.currency)}</strong><small>{METRIC_DEFINITIONS.confirmedValue}</small></Card>
          <Card><span className="metric-label">Valor completado</span><strong>{formatMoney(metrics.completedValue, metrics.currency)}</strong><small>{METRIC_DEFINITIONS.completedValue}</small></Card>
          <Card><span className="metric-label">Horas reservadas</span><strong>{metrics.reservedHours.toFixed(1)} h</strong><small>{METRIC_DEFINITIONS.reservedHours}</small></Card>
          <Card><span className="metric-label">Ocupación de agenda</span><strong>{metrics.occupancyPercent.toFixed(1)}%</strong><small>{METRIC_DEFINITIONS.occupancyPercent}</small></Card>
        </div>

        <div className="ss-performance-grid">
          <Card><h2>Distribución de reservas</h2><strong>{metrics.reservationCount} reservas en el periodo</strong>{states.map(s => <div className="ss-stat-row" key={s.label}><span>{s.label}</span><strong>{s.value}</strong><div className="ss-stat-track"><i style={{width: (s.value / total * 100) + "%", background: s.color}}/></div></div>)}</Card>
          <Card><h2>Ocupación</h2><div className="ss-occupancy-ring" style={{background: `conic-gradient(#93c348 ${Math.max(0, Math.min(100,metrics.occupancyPercent))}%, #a3b7a22e 0)`}}><span>{metrics.occupancyPercent.toFixed(1)}%</span></div><div className="ss-stat-row"><span>Capacidad abierta</span><strong>{metrics.openCapacityHours.toFixed(1)} h</strong></div><div className="ss-stat-row"><span>Agenda ocupada</span><strong>{metrics.agendaOccupiedHours.toFixed(1)} h</strong></div></Card>
          <Card><h2>Cobros del periodo</h2><small>{from} a {to} · caja real, sin anulaciones</small>{cashDay ? <><strong>{formatMoney(Number(cashDay.total_collected),metrics.currency)}</strong>{[{label:"Efectivo",value:Number(cashDay.cash_total),color:"#75a53e"},{label:"Yape",value:Number(cashDay.yape_total),color:"#8156ac"},{label:"Plin",value:Number(cashDay.plin_total),color:"#24a7a8"}].map(s => <div className="ss-stat-row" key={s.label}><span>{s.label}</span><strong>{formatMoney(s.value,metrics.currency)}</strong><div className="ss-stat-track"><i style={{width:(s.value/Math.max(1,Number(cashDay.total_collected))*100)+"%",background:s.color}}/></div></div>)}</> : <p>{cash?.error ? "No pudimos consultar la caja." : "No hay caja registrada para el periodo."}</p>}</Card>
        </div>
        {cashRows?.length ? <Card className="ss-cash-trend"><h2>Evolución de cobros</h2><div className="ss-cash-trend__rows">{cashRows.map(row=><div key={row.business_date} className="ss-stat-row"><span>{row.business_date}</span><strong>{formatMoney(Number(row.total_collected),metrics.currency)}</strong><div className="ss-stat-track"><i style={{width:`${Number(row.total_collected)/Math.max(1,...cashRows.map(r=>Number(r.total_collected)))*100}%`}}/></div></div>)}</div></Card> : null}
        <div className="phase7-activity-grid">
          <Card>
            <h2>Reservas por estado</h2>
            <dl className="phase7-state-breakdown">
              <div><dt>Total en periodo</dt><dd>{metrics.reservationCount}</dd></div>
              <div><dt>Pendientes</dt><dd>{metrics.pendingCount}</dd></div>
              <div><dt>Confirmadas</dt><dd>{metrics.confirmedCount}</dd></div>
              <div><dt>Completadas</dt><dd>{metrics.completedCount}</dd></div>
              <div><dt>Canceladas</dt><dd>{metrics.cancelledCount}</dd></div>
            </dl>
          </Card>
          <Card>
            <h2>Capacidad y bloqueo</h2>
            <dl className="phase7-state-breakdown">
              <div><dt>Capacidad abierta</dt><dd>{metrics.openCapacityHours.toFixed(1)} h</dd></div>
              <div><dt>Agenda ocupada</dt><dd>{metrics.agendaOccupiedHours.toFixed(1)} h</dd></div>
              <div><dt>Horas pendientes</dt><dd>{metrics.pendingHours.toFixed(1)} h</dd></div>
              <div><dt>Horas confirmadas y completadas</dt><dd>{metrics.reservedHours.toFixed(1)} h</dd></div>
            </dl>
          </Card>
        </div>

        <Card className="phase7-payments-pending"><h2>Valor de reservas y cobros</h2><p>El valor de reserva no equivale al dinero recibido. Consulta la caja para revisar adelantos y saldos pendientes.</p></Card>
      </>
    );
  } catch (error) {
    return <ErrorState title={error instanceof Phase7RepositoryError ? error.message : `No pudimos calcular las métricas de ${context.businessName}.`} />;
  }
}

