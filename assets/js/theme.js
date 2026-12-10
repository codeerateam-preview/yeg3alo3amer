/* ==========================================================================
   Theme — light / dark with a saved preference.
   The initial value is set by the inline script in index.html so the page
   never flashes the wrong theme; this module only handles toggling.
   ========================================================================== */

import { t } from "./i18n.js";

const STORAGE_KEY = "y3a-theme";

export function getTheme() {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function paint(theme) {
  document.documentElement.dataset.theme = theme;
  const button = document.getElementById("themeToggle");
  const use = document.getElementById("themeIconUse");
  if (button) button.setAttribute("aria-pressed", String(theme === "dark"));
  if (use) use.setAttribute("href", theme === "dark" ? "#i-sun" : "#i-moon");
  refreshThemeLabel();
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "dark" ? "#17140f" : "#24201C");
}

export function refreshThemeLabel() {
  const button = document.getElementById("themeToggle");
  if (button) button.setAttribute("aria-label", getTheme() === "dark" ? t("theme.toLight") : t("theme.toDark"));
}

export function setTheme(theme, { persist = true } = {}) {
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
  const button = document.getElementById("themeToggle");
  if (!button) return;
  button.addEventListener("click", () => {
    setTheme(getTheme() === "dark" ? "light" : "dark");
  });
}
