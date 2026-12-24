const E164 = /^[+][1-9][0-9]{7,14}$/;

export function buildWhatsAppChatHref(recipientE164: string, message?: string) {
  const normalized = recipientE164.trim();
  if (!E164.test(normalized)) return null;
  const phone = normalized.slice(1);
  const text = message?.trim();
  return text
    ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
    : `https://wa.me/${phone}`;
}

type PublicInquiry = {
  businessName: string;
  courtName?: string;
  sportName?: string;
  sportOptions?: string[];
  date?: string;
  start?: string;
  end?: string;
  durationHours?: number;
  pending?: boolean;
};

function displayDate(date: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date.split("-").reverse().join("/") : date;
}

function displayDuration(hours?: number, start?: string, end?: string) {
  let minutes = hours !== undefined && Number.isFinite(hours) && hours > 0 ? Math.round(hours * 60) : 0;
  if (!minutes && start && end && /^\d{2}:\d{2}$/.test(start) && /^\d{2}:\d{2}$/.test(end)) {
    const asMinutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
    minutes = asMinutes(end) - asMinutes(start);
  }
  if (minutes <= 0) return null;
  const wholeHours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return [wholeHours ? `${wholeHours} ${wholeHours === 1 ? "hora" : "horas"}` : "", remainder ? `${remainder} min` : ""].filter(Boolean).join(" y ");
}

/** Texto editable para una consulta manual, nunca una reserva confirmada. */
export function buildPublicInquiryMessage(details: PublicInquiry) {
  const { businessName, courtName, sportName, sportOptions, date, start, end, durationHours, pending } = details;
  const duration = displayDuration(durationHours, start, end);
  return [
    `Hola, encontré ${businessName} en Caxas SportCenter y quisiera consultar disponibilidad y tarifas.`,
    courtName ? `Cancha: ${courtName}` : null,
    sportName ? `Deporte: ${sportName}` : sportOptions?.length ? `Deportes: ${[...new Set(sportOptions)].join(" / ")}` : null,
    date ? `${pending ? "Fecha preferida" : "Fecha"}: ${displayDate(date)}` : null,
    !pending && start && end ? `Horario: ${start} a ${end}` : null,
    duration ? (pending ? `Me interesan ${duration}.` : `Duración: ${duration}`) : null,
    pending ? "¿Podrían informarme los horarios y tarifas de este campo?" : "¿Podrían confirmar disponibilidad y tarifa?",
  ].filter(Boolean).join("\n");
}
