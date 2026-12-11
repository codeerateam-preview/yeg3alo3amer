/* ==========================================================================
   Entry point — wires the modules together.
   ========================================================================== */

import { CONTACT } from "./data.js?v=r12110500";
import { initLang, onChange, t } from "./i18n.js?v=r12110500";
import { initTheme, refreshThemeLabel } from "./theme.js?v=r12110500";
import { renderMenu } from "./menu.js?v=r12110500";
import { refreshHoursStatus, renderComponents } from "./components.js?v=r12110500";
import { initHeader, initMobileNav, initActiveSection, initBackToTop, refreshNavLabel } from "./nav.js?v=r12110500";
import { initReveal } from "./reveal.js?v=r12110500";
import { initFloats } from "./floats.js?v=r12110500";
import { initReviews, renderReviews } from "./reviews.js?v=r12110500";

/* Every contact link is built from CONTACT, so the number lives in one place. */
function applyContactLinks() {
  const whatsapp = `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(t("wa.message"))}`;
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(CONTACT.mapsQuery)}`;

  document.querySelectorAll("[data-wa-link]").forEach((link) => {
    const offer = link.dataset.waOffer;
    link.setAttribute("href", offer ? `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(offer)}` : whatsapp);
  });
  document.querySelectorAll('[data-contact="tel"]').forEach((link) => link.setAttribute("href", `tel:${CONTACT.phone}`));
  document.querySelectorAll('[data-contact="mail"]').forEach((link) => link.setAttribute("href", `mailto:${CONTACT.email}`));
  document.querySelectorAll('[data-contact="map"]').forEach((link) => link.setAttribute("href", maps));

  /* The visible number and email are painted from the same record. */
  const text = { phone: CONTACT.phoneDisplay, email: CONTACT.email };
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
    data.telephone = CONTACT.phone;
    data.email = CONTACT.email;
    node.textContent = JSON.stringify(data, null, 2);
  } catch {
    /* A malformed block is left exactly as published rather than replaced. */
  }
}

function renderContent() {
  renderMenu();
  renderComponents();
  renderReviews();
  applyContactLinks();
  refreshThemeLabel();
  refreshNavLabel();
  initReveal();
}

function boot() {
  initTheme();
  initLang();
  initHeader();
  initMobileNav();
  initActiveSection();
  initBackToTop();
  initReviews();
  renderContent();
  initFloats();
  syncStructuredData();

  onChange(() => renderContent());

  /* The badge is time-sensitive: refresh it once a minute so a page left open overnight flips state. */
  window.setInterval(refreshHoursStatus, 60_000);
}

boot();
