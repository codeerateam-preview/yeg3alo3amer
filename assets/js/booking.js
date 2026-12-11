/* ==========================================================================
   Table booking — a real form with validation that ends in a WhatsApp message
   and, when a backend answers, a reservation row the restaurant can confirm.
   Nothing on this page ever says a table is booked before the restaurant says so.
   ========================================================================== */

import { t, getLang } from "./i18n.js?v=r12110712";
import { contact, settings, canReserve } from "./store.js?v=r12110712";
import { API_BASE } from "./config.js?v=r12110712";

let lastResult = null;

const todayIso = () => new Date().toISOString().slice(0, 10);

function message(data) {
  const s = settings().ordering || {};
  const lang = getLang();
  const intro = lang === "ar" ? (s.reservationMessageAr || "مرحبًا، أريد حجز طاولة.") : (s.reservationMessageEn || "Hello, I would like to book a table.");
  const rows = lang === "ar"
    ? [["الاسم", data.name], ["الهاتف", data.phone], ["عدد الأفراد", data.people], ["التاريخ", data.date], ["الوقت", data.time], ["ملاحظات", data.note || "—"]]
    : [["Name", data.name], ["Phone", data.phone], ["Party size", data.people], ["Date", data.date], ["Time", data.time], ["Notes", data.note || "—"]];
  const ask = lang === "ar" ? "برجاء تأكيد الحجز." : "Please confirm the booking.";
  return [intro, "", ...rows.map(([k, v]) => `${k}: ${v}`), "", ask].join("\n");
}

export function bookingWhatsappHref(data) {
  const number = String(contact().whatsapp || "").replace(/\D/g, "");
  return `https://wa.me/${number}?text=${encodeURIComponent(message(data))}`;
}

function field(name, label, attrs = {}) {
  return `<label class="field"><span>${label}</span><input name="${name}" ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(" ")} required></label>`;
}

export function renderBooking() {
  const host = document.getElementById("bookingApp");
  if (!host) return;

  const section = host.closest("section");
  if (!canReserve()) {
    if (section) section.hidden = true;
    return;
  }
  if (section) section.hidden = false;

  host.innerHTML = `
    <form class="booking-form" id="bookingForm" novalidate>
      <div class="booking-grid">
        ${field("name", t("booking.name"), { maxlength: "80", autocomplete: "name" })}
        ${field("phone", t("booking.phone"), { type: "tel", inputmode: "tel", maxlength: "20", dir: "ltr", autocomplete: "tel" })}
        ${field("people", t("booking.people"), { type: "number", min: "1", max: "40", value: "2" })}
        ${field("date", t("booking.date"), { type: "date", min: todayIso(), value: todayIso() })}
        ${field("time", t("booking.time"), { type: "time", min: "12:00", max: "23:30", value: "20:00" })}
        <label class="field field--wide"><span>${t("booking.note")}</span><textarea name="note" rows="3" maxlength="500"></textarea></label>
      </div>
      <p class="booking-error" id="bookingError" role="alert" hidden></p>
      <div class="booking-actions">
        <button class="btn btn--primary" type="submit">${t("booking.submit")}</button>
        <span class="booking-note">${t("booking.pendingNote")}</span>
      </div>
      <p class="booking-result" id="bookingResult" role="status" aria-live="polite" hidden></p>
    </form>`;

  const form = host.querySelector("#bookingForm");
  const error = host.querySelector("#bookingError");
  const result = host.querySelector("#bookingResult");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    error.hidden = true;
    const data = {
      name: form.elements.name.value.trim(),
      phone: form.elements.phone.value.trim(),
      people: Number(form.elements.people.value),
      date: form.elements.date.value,
      time: form.elements.time.value,
      note: form.elements.note.value.trim(),
    };

    if (data.name.length < 2) return fail(t("booking.errName"));
    if (!/^[+0-9 ()-]{6,20}$/.test(data.phone)) return fail(t("booking.errPhone"));
    if (!(data.people >= 1 && data.people <= 40)) return fail(t("booking.errPeople"));
    if (!data.date || data.date < todayIso()) return fail(t("booking.errDate"));
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(data.time)) return fail(t("booking.errTime"));

    function fail(text) {
      error.textContent = text;
      error.hidden = false;
      return false;
    }

    /* Record it if a backend is there; the WhatsApp message carries it either way. */
    let recorded = false;
    try {
      const res = await fetch(`${API_BASE}/api/public/reservations`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(data),
      });
      recorded = res.ok;
    } catch {
      recorded = false;
    }

    lastResult = { ...data, recorded };
    window.open(bookingWhatsappHref(data), "_blank", "noopener");
    result.textContent = recorded ? t("booking.sentRecorded") : t("booking.sent");
    result.hidden = false;
  });
}

export const bookingState = () => lastResult;
