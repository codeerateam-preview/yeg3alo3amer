/* ==========================================================================
   Store — one snapshot of everything the page renders.
   Loaded from the backend when it answers, otherwise from the bundled content.
   ========================================================================== */

import { loadSiteSnapshot } from "../../api-client.js?v=r12121630";
import {
  CATEGORIES, CONTACT, DISHES, FEATURED, HOURS, OFFERS, REVIEWS,
} from "./data.js?v=r12121630";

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

/* One snapshot per page, not one per module instance. Modules import this file
   with different ?v= stamps, which the browser loads as separate module
   instances: a snapshot held in a local variable would be filled by main.js
   and left empty in the copy the menu reads, so the page would keep showing the
   bundled demo data after the dashboard changed anything. The shared value
   lives on window so every instance sees the same snapshot. */
const SHARED = "__y3aSnapshot";
const SHARED_READY = "__y3aReady";

const shared = () => (typeof window === "undefined" ? null : window[SHARED] || null);
const current = () => shared() || snapshot;

let snapshot = shared() || local;
let ready = typeof window !== "undefined" && Boolean(window[SHARED_READY]);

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
    const payload = await loadSiteSnapshot();
    if (!payload || !Array.isArray(payload.menu)) throw new Error("bad payload");
    snapshot = fromApi(payload);
  } catch {
    snapshot = local;
  }
  ready = true;
  if (typeof window !== "undefined") {
    window[SHARED] = snapshot;
    window[SHARED_READY] = true;
  }
  return snapshot;
}

export const site = () => current();
export const settings = () => current().settings;
export const categories = () => current().categories;
export const menu = () => current().menu;
export const offers = () => current().offers;
export const reviews = () => current().reviews;
export const gallery = () => current().gallery;
export const usingApi = () => current().source === "api";
export const contact = () => current().settings.contact;
export const orderMode = () => current().settings.ordering.mode || "both";
export const canOrder = () => orderMode() !== "reserve";
export const canReserve = () => orderMode() !== "order";
