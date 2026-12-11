/* ==========================================================================
   Entry point — wires the modules together.
   ========================================================================== */

import { CONTACT } from "./data.js?v=r12120400";
import { initLang, onChange, t } from "./i18n.js?v=r12120400";
import { initTheme, refreshThemeLabel } from "./theme.js?v=r12120400";
import { renderMenu } from "./menu.js?v=r12120400";
import { refreshHoursStatus, renderComponents } from "./components.js?v=r12120400";
import { initHeader, initMobileNav, initActiveSection, initBackToTop, refreshNavLabel } from "./nav.js?v=r12120400";
import { initReveal } from "./reveal.js?v=r12120400";
import { initFloats } from "./floats.js?v=r12120400";
import { initReviews, renderReviews } from "./reviews.js?v=r12120400";
import { loadSite, canOrder, canReserve, contact } from "./store.js?v=r12120400";
import { initCart, refreshCart } from "./cart.js?v=r12120400";
import { renderBooking } from "./booking.js?v=r12120400";

/* Every contact link comes from the store: the dashboard settings when a
   backend answers, the bundled record when it does not. One source. */
function applyContactLinks() {
  const C = { ...CONTACT, ...(contact() || {}) };
  const whatsapp = `https://wa.me/${C.whatsapp}?text=${encodeURIComponent(t("wa.message"))}`;
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(C.mapsQuery)}`;

  document.querySelectorAll("[data-wa-link]").forEach((link) => {
    const offer = link.dataset.waOffer;
    link.setAttribute("href", offer ? `https://wa.me/${C.whatsapp}?text=${encodeURIComponent(offer)}` : whatsapp);
  });
  document.querySelectorAll('[data-contact="tel"]').forEach((link) => link.setAttribute("href", `tel:${C.phone}`));
  document.querySelectorAll('[data-contact="mail"]').forEach((link) => link.setAttribute("href", `mailto:${C.email}`));
  document.querySelectorAll('[data-contact="map"]').forEach((link) => link.setAttribute("href", maps));

  /* The visible number and email are painted from the same record. */
  const text = { phone: C.phoneDisplay, email: C.email };
  document.querySelectorAll("[data-contact-text]").forEach((el) => {
    const value = text[el.dataset.contactText];
    if (value) el.textContent = value;
  });
}

/* Keep the JSON-LD block honest against CONTACT: one record, one set of facts. */
function syncStructuredData() {
  const node = document.querySelector('script[type="application/ld+json"]');
  if (!node) return;
  try {
    const data = JSON.parse(node.textContent);
    const C = { ...CONTACT, ...(contact() || {}) };
    data.telephone = C.phone;
    data.email = C.email;
    node.textContent = JSON.stringify(data, null, 2);
  } catch {
    /* A malformed block is left exactly as published rather than replaced. */
  }
}

/* The operating mode set in the dashboard drives every section at once. */
function applyMode() {
  const reserve = canReserve();
  document.querySelectorAll("[data-nav-booking]").forEach((el) => { el.hidden = !reserve; });
  document.querySelectorAll("[data-order-only]").forEach((el) => { el.hidden = !canOrder(); });
  const section = document.getElementById("booking");
  if (section) section.hidden = !reserve;
}

function renderContent() {
  renderMenu();
  renderComponents();
  renderReviews();
  renderBooking();
  refreshCart();
  applyMode();
  applyContactLinks();
  refreshThemeLabel();
  refreshNavLabel();
  initReveal();
}

async function boot() {
  /* The header, theme and drawer are wired before the first network call so
     the menu button answers a tap that lands while the site data is still
     loading. Only the content below waits for the backend. */
  initTheme();
  initLang();
  initHeader();
  initMobileNav();
  initActiveSection();
  initBackToTop();
  initReviews();
  initCart();

  await loadSite();
  renderContent();
  initFloats();
  syncStructuredData();

  onChange(() => renderContent());

  /* The badge is time-sensitive: refresh it once a minute so a page left open overnight flips state. */
  window.setInterval(refreshHoursStatus, 60_000);
}

boot();
