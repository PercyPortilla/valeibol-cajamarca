"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { NET_HEIGHT_PRESETS, isPastLocalStart, isValidCustomerName, normalizeCustomerName, normalizePeruWhatsApp } from "@/lib/booking";
import { SupabaseBookingRepository } from "@/lib/data/repositories/supabaseBookingRepository";
import { consecutiveAvailableEnd } from "@/lib/availabilitySelection";
import { buildUnconfiguredCalendarDays, formatWeekRange, startOfWeekMonday, type AvailabilityWeekSnapshot } from "@/lib/availability";
import { buildWhatsAppChatHref, buildPublicInquiryMessage } from "@/lib/whatsapp/links";
import { courtIsMultiuse, courtSportLabel } from "@/lib/platform/courtLabels";

export type ShowcaseBookingCourt = { courtId: string; courtName: string; bookable: boolean };

type Props = {
  businessSlug: string;
  businessName: string;
  businessTimezone: string;
  snapshot: AvailabilityWeekSnapshot;
  showcaseCourts: ShowcaseBookingCourt[];
  activeCourtId: string | null;
  onCourtChange: (courtId: string) => void;
  courtSports: Record<string, { slug: string; name: string }[]>;
  selectedSportSlug: string;
  onSportChange: (slug: string) => void;
  contactPhoneE164: string | null;
  selectedDate: string | null;
  onDateChange: (date: string) => void;
  today: string;
  weekReference: string;
  onWeekChange: (step: -7 | 7) => void;
  onToday: () => void;
};

export function SanSebastianBookingBoard({
  businessSlug, businessName, businessTimezone, snapshot, showcaseCourts, activeCourtId, onCourtChange,
  courtSports, selectedSportSlug, onSportChange, contactPhoneE164, selectedDate, onDateChange,
  today, weekReference, onWeekChange, onToday,
}: Props) {
  const [durationHours, setDurationHours] = useState(1);
  const [selectedStart, setSelectedStart] = useState<string | null>(null);
  const [preferredDate, setPreferredDate] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [request, setRequest] = useState<{ courtId: string; courtName: string; sport: string; sportName: string; date: string; start: string; end: string; token: string } | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [netHeight, setNetHeight] = useState("");
  const submitting = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);
  useEffect(() => { if (request && !dialogRef.current?.open) dialogRef.current?.showModal(); }, [request]);

  function openRequest() {
    if (!validSelection || !chosenCourt || !sport || !selectedStart || !selectedEnd || snapshot.source !== "supabase") return;
    setCustomerName(""); setPhone(""); setNotes(""); setNetHeight(""); setRequestId(null); setError(null);
    setRequest({ courtId: chosenCourt.courtId, courtName: chosenCourt.courtName, sport: sport.slug, sportName: sport.name, date: day.date, start: selectedStart, end: selectedEnd, token: crypto.randomUUID() });
  }

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!request || submitting.current || saving || requestId) return;
    const name = normalizeCustomerName(customerName);
    const normalizedPhone = normalizePeruWhatsApp(phone);
    if (!isValidCustomerName(name) || !normalizedPhone) { setError("Ingresa tu nombre y un WhatsApp peruano válido."); return; }
    submitting.current = true; setSaving(true); setError(null);
    try {
      const result = await new SupabaseBookingRepository().submit({ businessSlug, courtId: request.courtId, sport: request.sport, notes, date: request.date, start: request.start, end: request.end, netHeightCm: request.sport === "voley" ? NET_HEIGHT_PRESETS.find((preset) => preset.id === netHeight)?.cm ?? null : null, customerName: name, phoneE164: normalizedPhone, marketingOptIn: false, requestToken: request.token });
      if (!result.persisted || !result.requestId) throw new Error("No se recibió la confirmación de la solicitud.");
      setRequestId(result.requestId);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "No pudimos registrar la solicitud."); }
    finally { submitting.current = false; setSaving(false); }
  }

  const courts = useMemo(() => {
    const known = showcaseCourts.map((court) => ({ ...court }));
    for (const court of snapshot.courts) {
      if (!known.some((item) => item.courtId === court.courtId)) {
        known.push({ courtId: court.courtId, courtName: court.courtName, bookable: true });
      }
    }
    return known;
  }, [showcaseCourts, snapshot.courts]);
  const chosenCourt = courts.find((item) => item.courtId === activeCourtId) ?? courts[0];
  const operationalCourt = snapshot.courts.find((item) => item.courtId === chosenCourt?.courtId);
  // El showcase provisional no debe heredar accidentalmente la agenda de Campo 1.
  const pendingCourt = !chosenCourt?.bookable || !operationalCourt;
  const sports = courtSports[chosenCourt?.courtId ?? ""] ?? [];
  const sport = sports.find((item) => item.slug === selectedSportSlug) ?? sports[0];
  const days = !pendingCourt && operationalCourt ? operationalCourt.days : buildUnconfiguredCalendarDays(weekReference, today);
  const selectedDayKey = pendingCourt ? preferredDate : selectedDate;
  const day = days.find((item) => item.date === selectedDayKey) ?? days[0];
  const durationMinutes = durationHours * 60;
  const selectedEnd = selectedStart && day && !pendingCourt
    ? consecutiveAvailableEnd(day.slots, selectedStart, durationMinutes) : null;
  const validSelection = !!selectedEnd && !!selectedStart && !!sport && !!operationalCourt
    && !isPastLocalStart(day.date, selectedStart, operationalCourt.timezone);

  useEffect(() => { setSelectedStart(null); }, [activeCourtId, selectedDate, durationHours, weekReference]);
  useEffect(() => { setPreferredDate(null); }, [activeCourtId, weekReference]);

  function chooseDay(date: string) {
    onDateChange(date);
    if (pendingCourt) setPreferredDate(date);
  }

  const details = validSelection && chosenCourt && sport && selectedStart && selectedEnd
    ? buildPublicInquiryMessage({ businessName, courtName: chosenCourt.courtName, sportName: sport.name, date: day.date, start: selectedStart, end: selectedEnd, durationHours })
    : pendingCourt && sport && chosenCourt
      ? buildPublicInquiryMessage({ businessName, courtName: chosenCourt.courtName, sportName: sport.name, durationHours, date: preferredDate ?? undefined, pending: true })
      : null;
  const chatHref = details && contactPhoneE164 ? buildWhatsAppChatHref(contactPhoneE164, details) : null;
  const contactStatus = contactPhoneE164 ? "Coordinación directa por WhatsApp" : "Contacto del negocio por configurar";
  const availableCount = !pendingCourt && day
    ? day.slots.filter((slot) => slot.status === "available" &&
        !isPastLocalStart(slot.date, slot.start, operationalCourt!.timezone) &&
        consecutiveAvailableEnd(day.slots, slot.start, durationMinutes)).length : 0;
  const firstEligibleStart = !pendingCourt && day
    ? day.slots.find((slot) => slot.status === "available" &&
      !isPastLocalStart(slot.date, slot.start, operationalCourt!.timezone) &&
      consecutiveAvailableEnd(day.slots, slot.start, durationMinutes))?.start ?? null : null;
  function freeStartsForDate(date: typeof days[number]) {
    if (pendingCourt || !operationalCourt) return 0;
    return date.slots.filter((slot) => slot.status === "available" &&
      !isPastLocalStart(slot.date, slot.start, operationalCourt.timezone) &&
      !!consecutiveAvailableEnd(date.slots, slot.start, durationMinutes)).length;
  }

  return <div className="ss-booking-board" aria-label="Pizarra de horarios de San Sebastián" data-contact-ready={contactPhoneE164 ? "true" : "false"}>
    <div className="ss-booking-board__top">
      <div><h3>La pizarra de San Sebastián</h3><p>Tu cancha, tu deporte, tu próximo partido. Elige cómo quieres jugar.</p></div>
      <span className="ss-booking-board__tag"><span className="ss-booking-board__tag-dot" aria-hidden="true" /> {contactStatus}</span>
    </div>
    <div className="ss-booking-board__progress" aria-label="Pasos de la consulta">
      {["Cancha", "Deporte", "Duración", "Horario"].map((step, index) => <div key={step}
        className={`ss-booking-board__progress-item${index < 3 || validSelection ? " is-done" : " is-current"}`}>
        <b aria-hidden="true">{index < 3 || validSelection ? "✓" : index + 1}</b><span>{step}</span>
      </div>)}
    </div>
    <div className="ss-booking-board__choices">
      <fieldset className="ss-booking-board__choice"><legend>1. Elige tu campo</legend>
        <div className="ss-booking-board__buttons">
          {courts.map((court) => <button key={court.courtId} type="button"
            className={chosenCourt?.courtId === court.courtId ? "ss-booking-board__button is-selected" : "ss-booking-board__button"}
            aria-pressed={chosenCourt?.courtId === court.courtId}
            aria-label={`${court.courtName}: ${court.bookable ? "ver horarios" : "horarios por confirmar"}`}
            onClick={() => { setPreferredDate(null); onCourtChange(court.courtId); }}>
            {court.courtName}<small>{courtSportLabel(courtSports[court.courtId] ?? [])}</small><small>{court.bookable ? "Ver horarios" : "Horarios por confirmar"}</small>
          </button>)}
        </div>
      </fieldset>
      <fieldset className="ss-booking-board__choice"><legend>2. ¿Qué deporte jugarás?</legend>
        <div className="ss-booking-board__buttons">
          {sports.map((option) => <button key={option.slug} type="button"
            className={sport?.slug === option.slug ? "ss-booking-board__button is-selected" : "ss-booking-board__button"}
            aria-pressed={sport?.slug === option.slug}
            onClick={() => onSportChange(option.slug)}>{option.name}</button>)}
        </div>
        {courtIsMultiuse(sports) ? <small>Los deportes comparten una sola agenda del campo físico.</small> : null}
      </fieldset>
      <fieldset className="ss-booking-board__choice"><legend>3. ¿Cuántas horas?</legend>
        <div className="ss-booking-board__buttons">
          {[1, 2, 3, 4].map((hours) => <button type="button" key={hours}
            className={durationHours === hours ? "ss-booking-board__button is-selected" : "ss-booking-board__button"}
            aria-pressed={durationHours === hours} onClick={() => setDurationHours(hours)}>
            {hours} {hours === 1 ? "hora" : "horas"}</button>)}
        </div>
      </fieldset>
    </div>

    <>
      {pendingCourt ? <div className="ss-booking-board__pending" role="status">
        <span className="ss-booking-board__pending-icon" aria-hidden="true">i</span>
        <div><strong>{chosenCourt?.courtName ?? "Campo"} · Horarios y tarifas por confirmar</strong>
          <p>Puedes elegir un deporte compatible, la duración y un día preferido. Los horarios y tarifas de este campo aún no están publicados, así que no podemos mostrar horas libres u ocupadas. Consulta directamente al polideportivo.</p>
        </div>
      </div> : null}
      <div className="ss-booking-board__calendar">
        <div className="ss-booking-board__calendar-heading">
          <div><h3>4. {pendingCourt ? "Explora los días" : "Selecciona el día y la hora"}</h3>
            <p>{pendingCourt ? "Puedes señalar un día preferido para preguntar por su futura disponibilidad." : `Se consultan únicamente tramos continuos de ${durationHours} ${durationHours === 1 ? "hora" : "horas"}.`}</p>
          </div>
          <div className="ss-booking-board__week-nav" aria-label="Navegación de semanas">
            <button type="button" onClick={() => onWeekChange(-7)} disabled={startOfWeekMonday(weekReference) <= startOfWeekMonday(today)}>← Anterior</button>
            <button type="button" onClick={onToday}>Hoy</button>
            <button type="button" onClick={() => onWeekChange(7)}>Siguiente →</button>
          </div>
        </div>
        <p className="ss-booking-board__week-range">{formatWeekRange(days.map((item) => item.date))}</p>
        {!pendingCourt ? <div className="ss-booking-board__legend" aria-label="Estados de horarios">
          <span><i className="ss-booking-board__status-dot is-free" aria-hidden="true"/> Libre</span>
          <span><i className="ss-booking-board__status-dot is-busy" aria-hidden="true"/> Ocupado</span>
          <span><i className="ss-booking-board__status-dot is-unavailable" aria-hidden="true"/> No disponible</span>
        </div> : <p className="ss-booking-board__legend ss-booking-board__legend--pending">Sin disponibilidad publicada: ningún día se considera libre ni ocupado todavía.</p>}
        <div className="ss-booking-board__dates" role="group" aria-label="Seleccionar día">
          {days.map((item) => <button type="button" key={item.date}
            aria-pressed={selectedDayKey === item.date}
            className={selectedDayKey === item.date ? "ss-booking-board__date is-selected" : "ss-booking-board__date"}
            onClick={() => chooseDay(item.date)}>
            <span>{item.weekdayShort}</span><strong>{item.dayNumber}</strong><small>{item.isToday ? "Hoy" : item.monthShort}</small>
            {!pendingCourt ? <em className={`ss-booking-board__date-availability${freeStartsForDate(item) === 0 ? " is-zero" : ""}`}>
              {freeStartsForDate(item) === 0 ? "Sin inicios" : `${freeStartsForDate(item)} libres`}
            </em> : null}
          </button>)}
        </div>
        <div className="ss-booking-board__times-heading">
          <strong>{pendingCourt && !preferredDate ? "Elige un día de la semana" : `${day?.weekdayLong} ${day?.dayNumber} ${day?.monthShort}`}</strong>
          <div><span>{pendingCourt ? "Agenda no publicada" : `${availableCount} ${availableCount === 1 ? "inicio libre" : "inicios libres"} para ${durationHours} h`}</span>
            {firstEligibleStart && !selectedStart ? <button className="ss-booking-board__quick-pick" type="button"
              onClick={() => setSelectedStart(firstEligibleStart)}>Elegir el primero ↗</button> : null}
          </div>
        </div>
        {pendingCourt ? <div key={`${chosenCourt?.courtId}-${day?.date}`} className="ss-booking-board__unconfigured" role="status">
          <div className="ss-booking-board__unconfigured-mark" aria-hidden="true" />
          <strong>Sin horarios publicados para {chosenCourt?.courtName}</strong>
          <p>{preferredDate === day?.date ? "Tomaremos este día como tu preferencia para la consulta por WhatsApp." : "Elige un día si quieres indicar una preferencia. Las horas aparecerán aquí cuando el propietario configure el campo."}</p>
        </div> : day?.slots.length ? <div className="ss-booking-board__slots" key={`${chosenCourt?.courtId}-${day.date}-${durationHours}`}>
          {day.slots.map((slot) => {
            const end = consecutiveAvailableEnd(day.slots, slot.start, durationMinutes);
            const isPast = isPastLocalStart(slot.date, slot.start, businessTimezone);
            const selectable = slot.status === "available" && !!end && !isPast;
            const chosen = selectedStart === slot.start && selectable;
            const status = isPast ? "past" : slot.status;
            const statusText = isPast ? "Pasado" : slot.status === "available" ? "Libre" : slot.status === "occupied" ? "Ocupado" : "No disponible";
            return <button type="button" key={slot.id} disabled={!selectable} aria-pressed={chosen}
              data-slot-status={status}
              className={`ss-booking-board__slot${chosen ? " is-selected" : ""}`}
              onClick={() => setSelectedStart(slot.start)}>
              <strong>{slot.start}–{selectable ? end : slot.end}</strong>
              <span className="ss-booking-board__slot-status"><i aria-hidden="true" className={`ss-booking-board__status-dot is-${status}`} />{statusText}</span>
              {chosen ? <small className="ss-booking-board__slot-note">Horario elegido</small> : slot.status === "available" && !selectable && !isPast
                ? <small className="ss-booking-board__slot-note">No alcanza para {durationHours} h seguidas</small> : null}
            </button>;
          })}
        </div> : <p className="ss-booking-board__empty">Sin horas para este día. Elige otro día para consultar.</p>}
      </div>
      <div className="ss-booking-board__summary" aria-live="polite">
        <div><span>Tu consulta</span><strong>{chosenCourt?.courtName} · {sport?.name ?? "Elige deporte"} · {durationHours} {durationHours === 1 ? "hora" : "horas"}</strong>
          <small>{pendingCourt ? `Horarios por confirmar${preferredDate ? ` · Prefieres ${preferredDate}` : ""}` : validSelection ? `${day.date} · ${selectedStart} a ${selectedEnd}` : "Selecciona una hora libre para continuar"}</small></div>
        {validSelection && snapshot.source === "supabase" ? <button type="button" className="ss-booking-board__cta" onClick={openRequest}>Solicitar reserva →</button> : <span className="ss-booking-board__cta ss-booking-board__cta--disabled" aria-disabled="true">Elige un horario disponible</span>}
      </div>
    </>
    {chatHref ? <p><a href={chatHref} target="_blank" rel="noopener noreferrer">Coordinación directa por WhatsApp</a></p> : null}
    <p className="ss-booking-board__disclaimer">La solicitud queda pendiente de confirmación del negocio; no se realiza ningún pago automático.</p>
    <dialog ref={dialogRef} className="booking-dialog" aria-label="Solicitar reserva" onCancel={(event) => { if (saving) event.preventDefault(); }} onClose={() => { if (!saving) setRequest(null); }}>
      {request ? <div className="ss-request-dialog"><h2>{requestId ? "Solicitud registrada" : "Solicitar reserva"}</h2><p>{request.courtName} · {request.sportName} · {request.date} · {request.start}–{request.end}</p>
        {requestId ? <><p>Tu solicitud está pendiente de confirmación.</p><p>Código: <strong>{requestId}</strong></p>{contactPhoneE164 ? <a className="button button--primary" href={buildWhatsAppChatHref(contactPhoneE164, `Hola, deseo coordinar el adelanto de mi solicitud ${requestId}. ${request.courtName}, ${request.sportName}, ${request.date}, ${request.start} a ${request.end}.`) ?? undefined} target="_blank" rel="noopener noreferrer">Coordinar adelanto por WhatsApp</a> : <p>El número de contacto aún no está configurado.</p>}</> : <form onSubmit={submitRequest}><label className="field"><span className="field__label">Nombre</span><input className="field__control" autoComplete="name" value={customerName} onChange={(event) => setCustomerName(event.target.value)} maxLength={120} required /></label><label className="field"><span className="field__label">WhatsApp</span><input className="field__control" type="tel" autoComplete="tel" inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} required /></label>{request.sport === "voley" ? <label className="field"><span className="field__label">Altura de malla (cm)</span><select className="field__control" value={netHeight} onChange={(event) => setNetHeight(event.target.value)} required><option value="">Selecciona una altura</option>{NET_HEIGHT_PRESETS.map((preset) => <option key={preset.id} value={preset.id}>{preset.label}</option>)}</select></label> : null}<label className="field"><span className="field__label">Comentario opcional</span><textarea className="field__control" value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={500} /></label>{error ? <p role="alert">{error}</p> : null}<button className="button button--primary" disabled={saving}>{saving ? "Guardando…" : "Enviar solicitud"}</button></form>}
        <button className="button button--secondary" type="button" disabled={saving} onClick={() => dialogRef.current?.close()}>Cerrar</button></div> : null}
    </dialog>
  </div>;
}
