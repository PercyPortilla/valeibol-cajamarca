"use client";

import { useState, useTransition } from "react";
import { closeCashDayAction, openCashDayAction, registerCollectionAction, type AdminActionResult } from "@/app/admin/(protected)/actions";

type CashDay = {
  cashDayId: string; status: "open" | "closed"; openingCash: number; countedCash: number | null;
  expectedCash: number; cashTotal: number; yapeTotal: number; plinTotal: number; totalCollected: number; difference: number | null;
};
type Reservation = { id: string; label: string; totalAmount: number; currency: string };
type Collection = { id: string; customerName: string | null; courtName: string; method: "cash" | "yape" | "plin"; amount: number; currency: string; collectedAt: string; note: string | null; voidedAt: string | null };

const money = (value: number, currency = "PEN") => new Intl.NumberFormat("es-PE", { style: "currency", currency, minimumFractionDigits: 2 }).format(value);
const methodLabel = (method: "cash" | "yape" | "plin") => method === "cash" ? "Efectivo" : method === "yape" ? "Yape" : "Plin";

export function AdminCashRegister({ cashDay, reservations, collections, canClose }: { cashDay: CashDay | null; reservations: Reservation[]; collections: Collection[]; canClose: boolean }) {
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<AdminActionResult | null>(null);
  const [method, setMethod] = useState<"cash" | "yape" | "plin">("cash");
  const run = (work: () => Promise<AdminActionResult>) => startTransition(async () => setFeedback(await work()));
  if (!cashDay) return <section className="cash-open-card"><div><span className="eyebrow">CAJA DE HOY</span><h2>Abre la caja para registrar cobros.</h2><p>Indica el fondo inicial de efectivo. Yape y Plin se registrarán aparte, sin mezclarse con el efectivo físico.</p></div><form onSubmit={(event) => { event.preventDefault(); const amount = Number(new FormData(event.currentTarget).get("openingCash")); run(() => openCashDayAction(amount)); }}><label className="field"><span className="field__label">Fondo inicial de efectivo</span><input className="field__control" type="number" name="openingCash" min="0" step="0.01" defaultValue="0" required /></label><button className="button button--primary" disabled={pending}>Abrir caja</button></form>{feedback ? <p className={feedback.ok ? "cash-feedback is-ok" : "cash-feedback is-error"}>{feedback.message}</p> : null}</section>;

  return <div className="cash-register">
    <section className="cash-register__summary">
      <div><span className="eyebrow">CAJA DE HOY · {cashDay.status === "open" ? "ABIERTA" : "CERRADA"}</span><h2>{cashDay.status === "open" ? "Cobros y cuadre diario" : "Caja cerrada"}</h2><p>{cashDay.status === "open" ? "Registra adelantos, pagos parciales o pagos completos. El saldo de cada reserva se valida automáticamente." : "El cierre quedó guardado como registro de auditoría."}</p></div>
      <div className="cash-register__total"><span>Total cobrado</span><strong>{money(cashDay.totalCollected)}</strong></div>
    </section>
    <section className="cash-register__metrics" aria-label="Resumen de caja"><div><small>Efectivo</small><strong>{money(cashDay.cashTotal)}</strong></div><div><small>Yape</small><strong>{money(cashDay.yapeTotal)}</strong></div><div><small>Plin</small><strong>{money(cashDay.plinTotal)}</strong></div><div><small>Efectivo esperado</small><strong>{money(cashDay.expectedCash)}</strong></div></section>
    {cashDay.status === "open" ? <section className="cash-register__workbench">
      <form className="cash-register__collect" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); run(() => registerCollectionAction({ reservationId: String(form.get("reservationId")), amount: Number(form.get("amount")), method, note: String(form.get("note") ?? "") })); event.currentTarget.reset(); }}>
        <div><span className="eyebrow">NUEVO COBRO</span><h3>Registrar pago de una reserva</h3></div>
        <label className="field"><span className="field__label">Reserva</span><select className="field__control" name="reservationId" required defaultValue=""><option value="" disabled>Selecciona una reserva</option>{reservations.map((reservation) => <option value={reservation.id} key={reservation.id}>{reservation.label} · {money(reservation.totalAmount, reservation.currency)}</option>)}</select></label>
        <label className="field"><span className="field__label">Monto recibido</span><input className="field__control" type="number" name="amount" min="0.01" step="0.01" required placeholder="0.00" /></label>
        <fieldset className="cash-methods"><legend>Método de pago</legend>{(["cash", "yape", "plin"] as const).map((item) => <button type="button" key={item} className={method === item ? "is-active" : ""} onClick={() => setMethod(item)}>{methodLabel(item)}</button>)}</fieldset>
        <label className="field"><span className="field__label">Nota opcional</span><input className="field__control" name="note" maxLength={500} placeholder="Ej.: adelanto para asegurar horario" /></label>
        <button className="button button--primary" disabled={pending || !reservations.length}>{reservations.length ? "Registrar cobro" : "No hay reservas cobrables"}</button>
      </form>
      {canClose ? <form className="cash-register__close" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); run(() => closeCashDayAction(Number(form.get("countedCash")), String(form.get("note") ?? ""))); }}><span className="eyebrow">CIERRE DEL DÍA</span><h3>Cuadra el efectivo físico</h3><p>Esperado: <strong>{money(cashDay.expectedCash)}</strong></p><label className="field"><span className="field__label">Efectivo contado</span><input className="field__control" type="number" name="countedCash" min="0" step="0.01" required /></label><label className="field"><span className="field__label">Observación</span><input className="field__control" name="note" maxLength={500} placeholder="Obligatoria si existe diferencia" /></label><button className="button button--secondary" disabled={pending}>Cerrar caja</button></form> : null}
    </section> : <section className="cash-register__closed"><span>Efectivo contado</span><strong>{money(cashDay.countedCash ?? 0)}</strong><span className={(cashDay.difference ?? 0) === 0 ? "is-balanced" : "is-difference"}>Diferencia: {money(cashDay.difference ?? 0)}</span></section>}
    {feedback ? <p className={feedback.ok ? "cash-feedback is-ok" : "cash-feedback is-error"}>{feedback.message}</p> : null}
    <section className="cash-register__history"><div><span className="eyebrow">MOVIMIENTOS DE HOY</span><h3>Cobros registrados</h3></div>{collections.length ? <div className="cash-register__list">{collections.map((collection) => <div key={collection.id}><time>{new Intl.DateTimeFormat("es-PE", { hour: "2-digit", minute: "2-digit" }).format(new Date(collection.collectedAt))}</time><span><strong>{collection.customerName ?? "Cliente"} · {collection.courtName}</strong><small>{methodLabel(collection.method)}{collection.note ? ` · ${collection.note}` : ""}</small></span><b>{collection.voidedAt ? "Anulado" : money(collection.amount, collection.currency)}</b></div>)}</div> : <p className="cash-register__empty">Todavía no hay cobros registrados hoy.</p>}</section>
  </div>;
}
