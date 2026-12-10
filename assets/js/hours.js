/* ==========================================================================
   Opening hours — pure logic, no DOM, so it can be unit-tested in Node.
   The restaurant closes after midnight every day, so a window is stored as
   "opens today, closes tomorrow". Minutes are measured from midnight, and a
   closing time that is not after the opening time is pushed into the next day.
   ========================================================================== */

import { HOURS } from "./data.js?v=r12110000";

const CAIRO_TIME_ZONE = "Africa/Cairo";

const MINUTES_PER_DAY = 1440;
const FRIDAY = 5;
const WEEKDAY_INDEX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** "01:00" -> 60 */
export function toMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

/**
 * The window for a given weekday, as minutes from midnight of that day.
 * Friday is the only day with different hours; every other day shares one row.
 * close <= open means the kitchen closes the following morning, so close is
 * pushed past midnight (01:00 -> 1500, 02:00 -> 1560).
 */
export function scheduleFor(dayIndex) {
  const row = dayIndex === FRIDAY ? HOURS.friday : HOURS.weekdays;
  const open = toMinutes(row.open);
  const closeToday = toMinutes(row.close);
  const close = closeToday <= open ? closeToday + MINUTES_PER_DAY : closeToday;
  return { open, close };
}

/** Weekday and minutes since midnight in Cairo, whatever the visitor's own zone. */
export function cairoClock(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CAIRO_TIME_ZONE,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const value = (type) => parts.find((part) => part.type === type)?.value ?? "";
  const dayIndex = WEEKDAY_INDEX[value("weekday")];
  const minutes = (Number(value("hour")) % 24) * 60 + Number(value("minute"));

  if (!Number.isInteger(dayIndex) || Number.isNaN(minutes)) {
    throw new Error(`Could not read the Cairo clock from "${value("weekday")} ${value("hour")}:${value("minute")}"`);
  }
  return { dayIndex, minutes };
}

/**
 * Is the restaurant open at a given weekday and minute of that day?
 * Two windows can cover the moment: today's, and yesterday's when yesterday's
 * closing time spilled past midnight.
 */
export function isOpenAt(dayIndex, minutes) {
  const today = scheduleFor(dayIndex);
  if (minutes >= today.open && minutes < today.close) return true;

  const yesterday = scheduleFor((dayIndex + 6) % 7);
  const spill = yesterday.close - MINUTES_PER_DAY;
  return spill > 0 && minutes < spill;
}

/** Is the restaurant open right now, in Cairo? */
export function isOpenNow(date = new Date()) {
  const { dayIndex, minutes } = cairoClock(date);
  return isOpenAt(dayIndex, minutes);
}
