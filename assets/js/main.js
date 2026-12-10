/* ==========================================================================
   Entry point — wires the modules together.
   ========================================================================== */

import { CONTACT } from "./data.js";
import { initLang, onChange, t } from "./i18n.js";
import { initTheme, refreshThemeLabel } from "./theme.js";
import { renderMenu } from "./menu.js";
import { refreshHoursStatus, renderComponents } from "./components.js";
import { initHeader, initMobileNav, initActiveSection, initBackToTop } from "./nav.js";
import { initReveal } from "./reveal.js";

/* Every contact link is built from CONTACT, so the number lives in one place. */
function applyContactLinks() {
  const whatsapp = `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(t("wa.message"))}`;
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(CONTACT.mapsQuery)}`;

  document.querySelectorAll("[data-wa-link]").forEach((link) => link.setAttribute("href", whatsapp));
  document.querySelectorAll('[data-contact="tel"]').forEach((link) => link.setAttribute("href", `tel:${CONTACT.phone}`));
  document.querySelectorAll('[data-contact="mail"]').forEach((link) => link.setAttribute("href", `mailto:${CONTACT.email}`));
  document.querySelectorAll('[data-contact="map"]').forEach((link) => link.setAttribute("href", maps));
}

function renderContent() {
  renderMenu();
  renderComponents();
  applyContactLinks();
  refreshThemeLabel();
  initReveal();
}

function boot() {
  initTheme();
  initLang();
  initHeader();
  initMobileNav();
  initActiveSection();
  initBackToTop();
  renderContent();

  onChange(() => renderContent());

  /* The badge is time-sensitive: refresh it once a minute so a page left open overnight flips state. */
  window.setInterval(refreshHoursStatus, 60_000);
}

boot();
