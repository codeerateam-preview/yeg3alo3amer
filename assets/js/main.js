/* ==========================================================================
   Entry point — wires the modules together.
   ========================================================================== */

import { CONTACT } from "./data.js";
import { initLang, onChange, t } from "./i18n.js";
import { initTheme, refreshThemeLabel } from "./theme.js";
import { initMenu, renderMenu } from "./menu.js";
import { refreshHoursStatus, renderComponents } from "./components.js";
import { initHeader, initMobileNav, initActiveSection, initBackToTop } from "./nav.js";
import { initReveal } from "./reveal.js";

function applyWhatsAppLinks() {
  const href = `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(t("wa.message"))}`;
  document.querySelectorAll("[data-wa-link]").forEach((link) => {
    link.setAttribute("href", href);
  });
}

function renderContent() {
  renderMenu();
  renderComponents();
  applyWhatsAppLinks();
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
