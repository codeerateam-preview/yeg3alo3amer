/* ==========================================================================
   hours.js — the restaurant's opening hours, shared by the dashboard's
   overview badge and the settings editor. Pure logic, no DOM.

   A window is "opens today, closes tomorrow" when the closing time is not
   after the opening time (01:00 after a 12:00 open). Times are minutes from
   midnight in Africa/Cairo, whatever the admin's own clock says.
   ========================================================================== */

const TZ = "Africa/Cairo";
const DAY = 1440;
const FRIDAY = 5;
const INDEX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export const DEFAULT_HOURS = {
  weekdays: { ar: "السبت – الخميس", en: "Saturday – Thursday", open: "12:00", close: "01:00" },
  friday: { ar: "الجمعة", en: "Friday", open: "14:00", close: "02:00" },
};

export function toMinutes(value) {
  const [hours, minutes] = String(value || "0:0").split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return 0;
  return hours * 60 + minutes;
}

export function toTime(minutes) {
  const value = ((minutes % DAY) + DAY) % DAY;
  return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
}

/** Normalise whatever is stored into the two rows the editor works with. */
export function readHours(settings) {
  const stored = settings?.hours || {};
  const row = (value, fallback) => ({
    ...fallback,
    ...(value && typeof value === "object" ? value : {}),
  });
  return {
    weekdays: row(stored.weekdays, DEFAULT_HOURS.weekdays),
    friday: row(stored.friday, DEFAULT_HOURS.friday),
  };
}

export function windowFor(hours, dayIndex) {
  const row = dayIndex === FRIDAY ? hours.friday : hours.weekdays;
  const open = toMinutes(row.open);
  const closeToday = toMinutes(row.close);
  return { open, close: closeToday <= open ? closeToday + DAY : closeToday };
}

export function isOpenAt(hours, dayIndex, minutes) {
  const today = windowFor(hours, dayIndex);
  if (minutes >= today.open && minutes < today.close) return true;
  const yesterday = windowFor(hours, (dayIndex + 6) % 7);
  const spill = yesterday.close - DAY;
  return spill > 0 && minutes < spill;
}

export function cairoClock(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  const get = (type) => parts.find((part) => part.type === type)?.value ?? "";
  return {
    dayIndex: INDEX[get("weekday")],
    minutes: (Number(get("hour")) % 24) * 60 + Number(get("minute")),
  };
}

export function isOpenNow(settings, date = new Date()) {
  try {
    const hours = readHours(settings);
    const { dayIndex, minutes } = cairoClock(date);
    if (!Number.isInteger(dayIndex) || Number.isNaN(minutes)) return null;
    return isOpenAt(hours, dayIndex, minutes);
  } catch {
    return null;
  }
}

/** "12:00 م – 01:00 ص" style label, derived so the owner never types it. */
export function rangeLabel(row, lang = "ar") {
  if (!row) return "";
  const clock = (value) => {
    const [hours, minutes] = String(value || "").split(":").map(Number);
    if (!Number.isFinite(hours)) return value || "";
    const date = new Date(Date.UTC(2026, 0, 1, hours, minutes || 0));
    return new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "ar-EG-u-nu-latn", {
      hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "UTC",
    }).format(date);
  };
  return `${clock(row.open)} – ${clock(row.close)}`;
}
