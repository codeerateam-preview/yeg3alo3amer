/* ==========================================================================
   api.js — the dashboard's only door to the backend.
   Wraps api-client.js: one session, one place that turns a 401 into a return
   to the sign-in screen, and the collections the screens read.
   ========================================================================== */

import {
  api as clientApi, signOut as clientSignOut, currentUser, downloadBackup,
  uploadImage, validateImage, imageUrl, UPLOAD_LIMIT,
} from "../../api-client.js?v=r12119000";
import { t } from "./i18n.js?v=r12119000";
import { rememberNames } from "./audit.js?v=r12119000";

export { downloadBackup, uploadImage, validateImage, imageUrl, UPLOAD_LIMIT };

export const state = {
  user: null,
  settings: null,
  counts: null,
};

let onSignedOut = () => {};

export function handleSignedOut(fn) { onSignedOut = fn; }

/** Every call goes through here. A lost session returns to the login screen. */
export async function api(path, options = {}) {
  try {
    return await clientApi(path, options);
  } catch (error) {
    if (error?.status === 401 && state.user) {
      state.user = null;
      onSignedOut();
      throw Object.assign(new Error(t("signedOut")), { status: 401 });
    }
    if (error instanceof TypeError) {
      throw Object.assign(new Error(t("networkFailed")), { status: 0 });
    }
    throw error;
  }
}

export async function signIn(email, password) {
  const out = await api("/api/auth/login", { method: "POST", body: { email, password } });
  state.user = out.user;
  return out.user;
}

export async function signOut() {
  try { await clientSignOut(); } catch { /* the local session is gone either way */ }
  state.user = null;
}

export async function restoreSession() {
  try {
    const user = await currentUser();
    if (!user) return null;
    state.user = { id: user.id, email: user.email, role: "admin" };
    return state.user;
  } catch {
    return null;
  }
}

/* ---------- collections ---------- */

export const COLLECTIONS = {
  menu: "/api/admin/menu",
  offers: "/api/admin/offers",
  reviews: "/api/admin/reviews",
  gallery: "/api/admin/gallery",
  categories: "/api/admin/categories",
};

const NAME_OF = {
  menu: (row) => row.ar || row.en,
  categories: (row) => row.ar || row.en,
  offers: (row) => row.ar || row.en,
  reviews: (row) => row.name_ar || row.name_en,
  gallery: (row) => row.caption_ar || row.caption_en,
};

export async function list(kind) {
  const out = await api(COLLECTIONS[kind]);
  const rows = out.rows || [];
  const pick = NAME_OF[kind];
  if (pick) rememberNames(rows.map((row) => [row.id, pick(row)]));
  return rows;
}

export async function create(kind, body) {
  const out = await api(COLLECTIONS[kind], { method: "POST", body });
  return out.row;
}

export async function update(kind, id, body) {
  const out = await api(`${COLLECTIONS[kind]}/${id}`, { method: "PUT", body });
  return out.row;
}

export async function remove(kind, id) {
  await api(`${COLLECTIONS[kind]}/${id}`, { method: "DELETE" });
}

/* ---------- orders, reservations, log ---------- */

export async function listOrders() {
  const rows = (await api("/api/admin/orders")).rows || [];
  rememberNames(rows.map((row) => [row.id, row.customer_name]));
  return rows;
}

export async function setOrderStatus(id, status) {
  return (await api(`/api/admin/orders/${id}`, { method: "PATCH", body: { status } })).row;
}

export async function deleteOrder(id) {
  await api(`/api/admin/orders/${id}`, { method: "DELETE" });
}

export async function listReservations() {
  const rows = (await api("/api/admin/reservations")).rows || [];
  rememberNames(rows.map((row) => [row.id, row.name]));
  return rows;
}

export async function setReservationStatus(id, status) {
  return (await api(`/api/admin/reservations/${id}`, { method: "PATCH", body: { status } })).row;
}

export async function deleteReservation(id) {
  await api(`/api/admin/reservations/${id}`, { method: "DELETE" });
}

export async function listAudit({ limit = 120, before, action } = {}) {
  const out = await api("/api/admin/audit", { method: "POST", body: { limit, before, action } });
  return out.rows || [];
}

export async function auditFor(id) {
  const out = await api("/api/admin/audit", { method: "POST", body: { limit: 40, id } });
  return out.rows || [];
}

/* ---------- settings ---------- */

export async function getSettings() {
  const out = await api("/api/admin/settings");
  state.settings = out.settings || {};
  return state.settings;
}

export async function saveSettings(patch) {
  const out = await api("/api/admin/settings", { method: "PUT", body: patch });
  state.settings = out.settings;
  return out.settings;
}

export async function overview() {
  const data = await api("/api/admin/overview");
  state.settings = data.settings;
  state.counts = data.counts;
  return data;
}

export async function changePassword(current, next) {
  return api("/api/admin/password", { method: "POST", body: { current, next } });
}
