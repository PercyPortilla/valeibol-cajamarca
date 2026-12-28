"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { closeCashDayAction, openCashDayAction, registerCollectionAction, voidCollectionAction, type AdminActionResult } from "@/app/admin/(protected)/actions";

type CashDay = {
  cashDayId: string; status: "open" | "closed"; openingCash: number; countedCash: number | null;
  expectedCash: number; cashTotal: number; yapeTotal: number; plinTotal: number; totalCollected: number; difference: number | null;
};
type Reservation = { id: string; label: string; totalAmount: number; currency: string; paidAmount: number; remainingAmount: number };
type Collection = { id: string; customerName: string | null; courtName: string; method: "cash" | "yape" | "plin"; amount: number; currency: string; collectedAt: string; note: string | null; voidedAt: string | null };

const money = (value: number, currency = "PEN") => new Intl.NumberFormat("es-PE", { style: "currency", currency, minimumFractionDigits: 2 }).format(value);
const methodLabel = (method: "cash" | "yape" | "plin") => method === "cash" ? "Efectivo" : method === "yape" ? "Yape" : "Plin";

export function AdminCashRegister({ cashDay, reservations, collections, canClose, timezone }: { cashDay: CashDay | null; reservations: Reservation[]; collections: Collection[]; canClose: boolean; timezone: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [reservationId, setReservationId] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [feedback, setFeedback] = useState<AdminActionResult | null>(null);
  const [method, setMethod] = useState<"cash" | "yape" | "plin">("cash");
  const [movementFilter, setMovementFilter] = useState<"all" | "cash" | "yape" | "plin">("all");
  const visibleCollections = collections.filter((collection) => movementFilter === "all" || collection.method === movementFilter);
  const selected = reservations.find((reservation) => reservation.id === reservationId);
  const run = (work: () => Promise<AdminActionResult>) => startTransition(async () => { const result = await work(); setFeedback(result); if (result.ok) router.refresh(); });
  if (!cashDay) return <section className="cash-open-card"><div><span className="eyebrow">CAJA DE HOY</span><h2>Abre la caja para registrar cobros.</h2><p>Indica el fondo inicial de efectivo. Yape y Plin se registrarán aparte, sin mezclarse con el efectivo físico.</p></div><form onSubmit={(event) => { event.preventDefault(); const amount = Number(new FormData(event.currentTarget).get("openingCash")); run(() => openCashDayAction(amount)); }}><label className="field"><span className="field__label">Fondo inicial de efectivo</span><input className="field__control" type="number" name="openingCash" min="0" step="0.01" defaultValue="0" required /></label><button className="button button--primary" disabled={pending}>Abrir caja</button></form>{feedback ? <p className={feedback.ok ? "cash-feedback is-ok" : "cash-feedback is-error"}>{feedback.message}</p> : null}</section>;

  return <div className="cash-register">
    <section className="cash-register__summary">
      <div><span className="eyebrow">CAJA DE HOY · {cashDay.status === "open" ? "ABIERTA" : "CERRADA"}</span><h2>{cashDay.status === "open" ? "Cobros y cuadre diario" : "Caja cerrada"}</h2><p>{cashDay.status === "open" ? "Registra adelantos, pagos parciales o pagos completos. El saldo de cada reserva se valida automáticamente." : "El cierre quedó guardado como registro de auditoría."}</p></div>
      <div className="cash-register__total"><span>Total cobrado</span><strong>{money(cashDay.totalCollected)}</strong></div>
    </section>
    <section className="cash-register__metrics" aria-label="Resumen de caja"><div><small>Efectivo</small><strong>{money(cashDay.cashTotal)}</strong></div><div><small>Yape</small><strong>{money(cashDay.yapeTotal)}</strong></div><div><small>Plin</small><strong>{money(cashDay.plinTotal)}</strong></div><div><small>Efectivo esperado</small><strong>{money(cashDay.expectedCash)}</strong></div></section>
    {cashDay.status === "open" ? <section className="cash-register__workbench">
      <form className="cash-register__collect" onSubmit={(event) => { event.preventDefault(); if (!selected || Number(amount) <= 0 || Number(amount) > selected.remainingAmount) { setFeedback({ ok: false, code: "validation", message: "El monto no puede superar el saldo pendiente." }); return; } startTransition(async () => { const result = await registerCollectionAction({ reservationId, amount: Number(amount), method, note }); setFeedback(result); if (result.ok) { setAmount(""); setNote(""); } router.refresh(); }); }}>
        <div><span className="eyebrow">NUEVO COBRO</span><h3>Registrar pago de una reserva</h3></div>
        <label className="field"><span className="field__label">Reserva</span><select className="field__control" name="reservationId" required value={reservationId} onChange={(event) => { setReservationId(event.target.value); setAmount(""); }}><option value="" disabled>Selecciona una reserva</option>{reservations.map((reservation) => <option value={reservation.id} key={reservation.id}>{reservation.label} · Saldo {money(reservation.remainingAmount, reservation.currency)}</option>)}</select></label>
        {selected ? <p aria-live="polite">Total: <strong>{money(selected.totalAmount, selected.currency)}</strong> · Pagado: <strong>{money(selected.paidAmount, selected.currency)}</strong> · Falta: <strong>{money(selected.remainingAmount, selected.currency)}</strong></p> : null}
        <label className="field"><span className="field__label">Monto recibido{selected ? ` (máximo ${money(selected.remainingAmount, selected.currency)})` : ""}</span><input className="field__control" type="number" name="amount" min="0.01" max={selected?.remainingAmount} step="0.01" required placeholder="0.00" value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
        <fieldset className="cash-methods"><legend>Método de pago</legend>{(["cash", "yape", "plin"] as const).map((item) => <button type="button" key={item} className={method === item ? "is-active" : ""} onClick={() => setMethod(item)}>{methodLabel(item)}</button>)}</fieldset>
        <label className="field"><span className="field__label">Nota opcional</span><input className="field__control" name="note" maxLength={500} placeholder="Ej.: adelanto para asegurar horario" value={note} onChange={(event) => setNote(event.target.value)} /></label>
        <button className="button button--primary" disabled={pending || !selected || selected.remainingAmount <= 0}>{selected && selected.remainingAmount <= 0 ? "Reserva pagada" : "Registrar cobro"}</button>
      </form>
      {canClose ? <form className="cash-register__close" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); run(() => closeCashDayAction(Number(form.get("countedCash")), String(form.get("note") ?? ""))); }}><span className="eyebrow">CIERRE DEL DÍA</span><h3>Cuadra el efectivo físico</h3><p>Esperado: <strong>{money(cashDay.expectedCash)}</strong></p><label className="field"><span className="field__label">Efectivo contado</span><input className="field__control" type="number" name="countedCash" min="0" step="0.01" required /></label><label className="field"><span className="field__label">Observación</span><input className="field__control" name="note" maxLength={500} placeholder="Obligatoria si existe diferencia" /></label><button className="button button--secondary" disabled={pending}>Cerrar caja</button></form> : null}
    </section> : <section className="cash-register__closed"><span>Efectivo contado</span><strong>{money(cashDay.countedCash ?? 0)}</strong><span className={(cashDay.difference ?? 0) === 0 ? "is-balanced" : "is-difference"}>Diferencia: {money(cashDay.difference ?? 0)}</span></section>}
    {feedback ? <p className={feedback.ok ? "cash-feedback is-ok" : "cash-feedback is-error"}>{feedback.message}</p> : null}
    <section className="cash-register__history"><div><span className="eyebrow">MOVIMIENTOS DE HOY</span><h3>Cobros registrados</h3></div><label className="field"><span className="field__label">Filtrar por método</span><select className="field__control" value={movementFilter} onChange={(event) => setMovementFilter(event.target.value as typeof movementFilter)}><option value="all">Todos</option><option value="cash">Efectivo</option><option value="yape">Yape</option><option value="plin">Plin</option></select></label>{visibleCollections.length ? <div className="cash-table-scroll" role="region" aria-label="Movimientos de caja, desplazar horizontalmente" tabIndex={0}><table className="cash-table"><thead><tr><th scope="col">Hora</th><th scope="col">Cliente</th><th scope="col">Cancha</th><th scope="col">Método</th><th scope="col">Nota</th><th scope="col">Importe</th>{canClose ? <th scope="col">Acción</th> : null}</tr></thead><tbody>{visibleCollections.map((collection) => <tr key={collection.id}><td><time dateTime={collection.collectedAt}>{new Intl.DateTimeFormat("es-PE", { hour: "2-digit", minute: "2-digit", timeZone: timezone }).format(new Date(collection.collectedAt))}</time></td><td>{collection.customerName ?? "Cliente"}</td><td>{collection.courtName}</td><td>{methodLabel(collection.method)}</td><td>{collection.note || "—"}</td><td>{collection.voidedAt ? "Anulado" : money(collection.amount, collection.currency)}</td>{canClose ? <td>{!collection.voidedAt && cashDay.status === "open" ? <button type="button" className="button button--ghost button--danger-soft" disabled={pending} onClick={() => { const reason = window.prompt("Indica el motivo de la anulación del cobro:"); if (reason?.trim() && window.confirm("¿Anular este cobro? El saldo de la reserva se actualizará y el movimiento quedará registrado.")) run(() => voidCollectionAction(collection.id, reason)); }}>Anular</button> : "—"}</td> : null}</tr>)}</tbody></table></div> : <p className="cash-register__empty">No hay cobros para el filtro seleccionado.</p>}</section>
  </div>;
}
