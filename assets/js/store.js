/* ==========================================================================
   Store — one snapshot of everything the page renders.
   Loaded from the backend when it answers, otherwise from the bundled content.
   ========================================================================== */

import { API_BASE } from "./config.js?v=r12110712";
import {
  CATEGORIES, CONTACT, DISHES, FEATURED, HOURS, OFFERS, REVIEWS,
} from "./data.js?v=r12110712";

const local = {
  categories: CATEGORIES,
  menu: DISHES,
  offers: OFFERS,
  reviews: REVIEWS,
  gallery: null,
  settings: {
    site: null,
    contact: CONTACT,
    hours: HOURS,
    ordering: {
      mode: "both",
      orderMessageAr: "مرحبًا، أريد أن أطلب من مطعم يجعلو عامر:",
      orderMessageEn: "Hello, I would like to order from Yeg3alo 3amer:",
      reservationMessageAr: "مرحبًا، أريد حجز طاولة في مطعم يجعلو عامر.",
      reservationMessageEn: "Hello, I would like to book a table at Yeg3alo 3amer.",
      recordOrders: true,
    },
    appearance: { defaultTheme: "light" },
  },
  source: "bundled",
};

let snapshot = local;
let ready = false;

/** Map the API shape onto the shape the renderers already speak. */
function fromApi(payload) {
  const s = payload.settings || {};
  return {
    categories: payload.categories || [],
    menu: (payload.menu || []).map((m) => ({
      id: m.id, category: m.category_id, price: m.price, ar: m.ar, en: m.en,
      descAr: m.desc_ar, descEn: m.desc_en, image: m.image, available: m.available !== 0,
    })),
    offers: (payload.offers || []).map((o) => ({
      id: o.id, ar: o.ar, en: o.en, peopleAr: o.people_ar, peopleEn: o.people_en,
      descAr: o.desc_ar, descEn: o.desc_en, itemsAr: o.items_ar || [], itemsEn: o.items_en || [],
      price: o.price, image: o.image, featured: Boolean(o.featured),
    })),
    reviews: (payload.reviews || []).map((r) => ({
      id: r.id, date: r.date, stars: r.stars, nameAr: r.name_ar, nameEn: r.name_en, ar: r.text_ar, en: r.text_en,
    })),
    gallery: (payload.gallery || []).map((g) => ({
      id: g.id, image: g.image, captionAr: g.caption_ar, captionEn: g.caption_en, altAr: g.alt_ar, altEn: g.alt_en,
    })),
    settings: {
      ...local.settings,
      ...s,
      contact: { ...local.settings.contact, ...(s.contact || {}) },
      ordering: { ...local.settings.ordering, ...(s.ordering || {}) },
    },
    source: "api",
  };
}

export async function loadSite() {
  if (ready) return snapshot;
  try {
    const res = await fetch(`${API_BASE}/api/public/site`, { headers: { accept: "application/json" } });
    if (!res.ok) throw new Error(String(res.status));
    const payload = await res.json();
    if (!payload || !Array.isArray(payload.menu)) throw new Error("bad payload");
    snapshot = fromApi(payload);
  } catch {
    snapshot = local;
  }
  ready = true;
  return snapshot;
}

export const site = () => snapshot;
export const settings = () => snapshot.settings;
export const categories = () => snapshot.categories;
export const menu = () => snapshot.menu;
export const offers = () => snapshot.offers;
export const reviews = () => snapshot.reviews;
export const gallery = () => snapshot.gallery;
export const usingApi = () => snapshot.source === "api";
export const contact = () => snapshot.settings.contact;
export const orderMode = () => snapshot.settings.ordering.mode || "both";
export const canOrder = () => orderMode() !== "reserve";
export const canReserve = () => orderMode() !== "order";
