/* ==========================================================================
   audit.js — how a change-log row reads to a person.

   The database writes "menu_items.delete" with the row id, which is exact and
   unreadable. This turns that into "حذف صنف — صينية كفتة" using the names the
   dashboard has seen: every list load remembers id -> name, and the memory
   outlives the page so a dish deleted later can still be named.
   ========================================================================== */

import { t, getLang } from "./i18n.js?v=r12121500";

const STORE = "y3a-admin-names";
const LIMIT = 600;

const ACTIONS = {
  "menu_items.insert": ["أضاف صنف", "added a dish"],
  "menu_items.update": ["عدّل صنف", "updated a dish"],
  "menu_items.delete": ["حذف صنف", "deleted a dish"],
  "menu_categories.insert": ["أضاف قسم", "added a category"],
  "menu_categories.update": ["عدّل قسم", "updated a category"],
  "menu_categories.delete": ["حذف قسم", "deleted a category"],
  "offers.insert": ["أضاف عرض", "added an offer"],
  "offers.update": ["عدّل عرض", "updated an offer"],
  "offers.delete": ["حذف عرض", "deleted an offer"],
  "reviews.insert": ["أضاف تقييم", "added a review"],
  "reviews.update": ["عدّل تقييم", "updated a review"],
  "reviews.delete": ["حذف تقييم", "deleted a review"],
  "gallery.insert": ["أضاف صورة", "added a photo"],
  "gallery.update": ["عدّل صورة", "updated a photo"],
  "gallery.delete": ["حذف صورة", "deleted a photo"],
  "orders.insert": ["طلب جديد", "new order"],
  "orders.update": ["حدّث حالة طلب", "updated an order"],
  "orders.delete": ["حذف طلب", "deleted an order"],
  "reservations.insert": ["حجز جديد", "new booking"],
  "reservations.update": ["حدّث حالة حجز", "updated a booking"],
  "reservations.delete": ["حذف حجز", "deleted a booking"],
  "site_settings.update": ["حدّث إعدادات الموقع", "updated the site settings"],
};

const TABLES = {
  menu_items: ["أصناف المنيو", "menu items"],
  menu_categories: ["أقسام المنيو", "categories"],
  offers: ["العروض", "offers"],
  reviews: ["التقييمات", "reviews"],
  gallery: ["معرض الصور", "gallery"],
  orders: ["الطلبات", "orders"],
  reservations: ["الحجوزات", "bookings"],
  site_settings: ["إعدادات الموقع", "site settings"],
};

export function actionLabel(action) {
  const pair = ACTIONS[action];
  return pair ? pair[getLang() === "en" ? 1 : 0] : String(action || "");
}

export function tableLabel(action) {
  const pair = TABLES[String(action || "").split(".")[0]];
  return pair ? pair[getLang() === "en" ? 1 : 0] : String(action || "");
}

function read() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE) || "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch (error) {
    return {};
  }
}

/** Remember the names behind ids, so a later delete can say what it deleted. */
export function rememberNames(pairs) {
  const store = read();
  let changed = false;
  for (const [id, name] of pairs) {
    if (!id || !name) continue;
    if (store[id] !== name) {
      store[id] = String(name);
      changed = true;
    }
  }
  if (!changed) return;
  const keys = Object.keys(store);
  if (keys.length > LIMIT) keys.slice(0, keys.length - LIMIT).forEach((key) => delete store[key]);
  try {
    localStorage.setItem(STORE, JSON.stringify(store));
  } catch (error) {
    /* private mode: the log falls back to the reference code */
  }
}

export function knownNames() {
  return new Map(Object.entries(read()));
}

/** One row of the change log, in the words of the interface.
 *  `action: false` leaves the verb out, for the screens that already show it
 *  in a badge of their own. */
export function describeAudit(row, names = null, { action = true } = {}) {
  const label = actionLabel(row.action);
  const raw = String(row.detail || "");
  const parts = raw.includes(" -> ") ? raw.split(" -> ").slice(-2) : [raw, ""];
  const id = parts[0];
  const status = parts[1];
  const map = names || knownNames();
  const name = id ? map.get(id) : "";
  const bits = [];
  if (name) bits.push(name);
  else if (id) bits.push(`#${id.replace(/^[a-z]+_/, "").slice(-6).toUpperCase()}`);
  if (status) bits.push(t(status) || status);
  const detail = bits.join(" · ");
  if (!action) return detail;
  return detail ? `${label} — ${detail}` : label;
}
