/* ==========================================================================
   Theme — light / dark with a saved preference.
   The initial value is set by the inline script in index.html so the page
   never flashes the wrong theme; this module only handles toggling.
   ========================================================================== */

import { t } from "./i18n.js?v=r12117400";

const STORAGE_KEY = "y3a-theme";

function getTheme() {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

/* The header and the mobile drawer both carry a toggle, so every control is
   found by attribute rather than by a single id. */
function paint(theme) {
  document.documentElement.dataset.theme = theme;
  const dark = theme === "dark";
  document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
    button.setAttribute("aria-pressed", String(dark));
  });
  document.querySelectorAll("[data-theme-icon]").forEach((use) => {
    use.setAttribute("href", dark ? "#i-sun" : "#i-moon");
  });
  refreshThemeLabel();
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", dark ? "#17140f" : "#24201C");
}

export function refreshThemeLabel() {
  const label = getTheme() === "dark" ? t("theme.toLight") : t("theme.toDark");
  document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
    button.setAttribute("aria-label", label);
  });
}

function setTheme(theme, { persist = true } = {}) {
  paint(theme);
  if (persist) {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (error) {
      /* private mode: the choice is not remembered */
    }
  }
}

export function initTheme() {
  paint(getTheme());
  document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      setTheme(getTheme() === "dark" ? "light" : "dark");
    });
  });
}
