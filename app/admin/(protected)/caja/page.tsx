import { AdminCashRegister } from "@/components/admin/AdminCashRegister";
import { ErrorState } from "@/components/ui/States";
import { requireAdminContext } from "@/lib/auth/server";
import { isLocalDevAdminUserId } from "@/lib/auth/localDev";
import { createServerSupabaseClient } from "@/lib/data/supabase/server";
import { createAdminReservationRepository } from "@/lib/data/adminService";
import { cashPageHref, parseCashCursor, type CashSearchParams } from "@/lib/admin/cashPagination";
import Link from "next/link";

const number = (value: number | string | null | undefined) => Number(value ?? 0);

export default async function AdminCashPage({ searchParams }: { searchParams: Promise<CashSearchParams> }) {
  const context = await requireAdminContext();
  const params = await searchParams;
  const view = params.view === "completed" ? "completed" : "active";
  const cursor = parseCashCursor(params);
  if (isLocalDevAdminUserId(context.userId)) return <ErrorState title="La caja requiere la base de datos conectada. Inicia sesión en producción para registrar cobros auditables." />;
  try {
    const supabase = await createServerSupabaseClient();
    const [dayResult, collectionsResult, reservationsResult] = await Promise.all([
      supabase.rpc("get_admin_cash_day"),
      supabase.rpc("get_admin_cash_collections", { p_limit: 100 }),
      createAdminReservationRepository({ local: false }).listPage({ view, limit: 100, cursor }),
    ]);
    if (dayResult.error || collectionsResult.error) throw dayResult.error ?? collectionsResult.error;
    const row = dayResult.data?.[0] ?? null;
    const cashDay = row ? { cashDayId: row.cash_day_id, status: row.cash_status, openingCash: number(row.opening_cash), countedCash: row.counted_cash === null ? null : number(row.counted_cash), expectedCash: number(row.expected_cash), cashTotal: number(row.cash_total), yapeTotal: number(row.yape_total), plinTotal: number(row.plin_total), totalCollected: number(row.total_collected), difference: row.cash_difference === null ? null : number(row.cash_difference) } : null;
    const collections = (collectionsResult.data ?? []).map((item) => ({ id: item.collection_id, customerName: item.customer_name, courtName: item.court_name, method: item.method, amount: number(item.amount), currency: item.currency, collectedAt: item.collected_at, note: item.note, voidedAt: item.voided_at }));
    const candidates = reservationsResult.items.filter((reservation) => ["pending", "confirmed", "completed"].includes(reservation.status));
    const balancesResult = await supabase.rpc("get_admin_reservation_balances", { p_reservation_ids: candidates.map((reservation) => reservation.id) });
    if (balancesResult.error) throw balancesResult.error;
    const balances = new Map((balancesResult.data ?? []).map((balance) => [balance.reservation_id, balance]));
    const reservations = candidates.flatMap((reservation) => {
      const balance = balances.get(reservation.id);
      if (!balance || number(balance.remaining_amount) <= 0) return [];
      const date = new Intl.DateTimeFormat("es-PE", { timeZone: context.timezone, dateStyle: "medium" }).format(new Date(reservation.startAt));
      const time = new Intl.DateTimeFormat("es-PE", { timeZone: context.timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
      return [{ id: reservation.id, label: `${reservation.customerName ?? "Sin nombre"} · ${reservation.courtName} · ${date} · ${time.format(new Date(reservation.startAt))}–${time.format(new Date(reservation.endAt))}`, totalAmount: reservation.totalAmount, currency: reservation.currency, paidAmount: number(balance.paid_amount), remainingAmount: number(balance.remaining_amount) }];
    });
    return <><header className="admin-topbar"><div><span className="eyebrow">COBROS Y CAJA</span><h1>Caja diaria</h1><p className="admin-subtitle">Registra adelantos y pagos de reservas. Efectivo, Yape y Plin se controlan por separado.</p></div></header>
      <nav className="admin-reservation-filters" aria-label="Reservas para cobrar">
        <Link href={cashPageHref("active")} className={view === "active" ? "admin-reservation-filter admin-reservation-filter--active" : "admin-reservation-filter"} aria-current={view === "active" ? "page" : undefined}>Activas</Link>
        <Link href={cashPageHref("completed")} className={view === "completed" ? "admin-reservation-filter admin-reservation-filter--active" : "admin-reservation-filter"} aria-current={view === "completed" ? "page" : undefined}>Completadas</Link>
      </nav>
      <p>El selector muestra los saldos pendientes de esta página de reservas. Usa las opciones de navegación para revisar otras páginas.</p>
      <AdminCashRegister cashDay={cashDay} reservations={reservations} collections={collections} timezone={context.timezone} canClose={context.role === "owner" || context.role === "admin"} />
      {cursor || reservationsResult.nextCursor ? <nav className="admin-reservation-actions" aria-label="Páginas de reservas para cobrar">
        {cursor ? <Link className="button button--ghost" href={cashPageHref(view)}>Volver al inicio</Link> : null}
        {reservationsResult.nextCursor ? <Link className="button button--ghost" href={cashPageHref(view, reservationsResult.nextCursor)}>Ver más reservas →</Link> : null}
      </nav> : null}
    </>;
  } catch {
    return <ErrorState title="No pudimos cargar la caja de hoy. Actualiza la página; si el problema continúa, revisa la conexión de Supabase." />;
  }
}
