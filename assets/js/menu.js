/* ==========================================================================
   Menu — category tabs and dish rows rendered from data.js
   ========================================================================== */

import { CATEGORIES, DISHES } from "./data.js?v=r12110000";
import { getLang, t } from "./i18n.js?v=r12110000";

const state = { filter: "all" };

function formatPrice(price) {
  return getLang() === "ar" ? `${price} ج.م` : `EGP ${price}`;
}

function dishRow(dish) {
  const lang = getLang();
  const row = document.createElement("div");
  row.className = "dish-row";
  row.innerHTML = `
    <div class="dish-row__name">${lang === "ar" ? dish.ar : dish.en}</div>
    <div class="dish-row__price">${formatPrice(dish.price)}</div>
    <p class="dish-row__desc">${lang === "ar" ? dish.descAr : dish.descEn}</p>
  `;
  return row;
}

function renderTabs() {
  const tabs = document.getElementById("menuTabs");
  if (!tabs) return;
  tabs.innerHTML = "";

  const entries = [{ id: "all", label: t("menu.all") }, ...CATEGORIES.map((category) => ({
    id: category.id,
    label: getLang() === "ar" ? category.ar : category.en,
  }))];

  entries.forEach((entry) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "menu-tab";
    button.dataset.filter = entry.id;
    button.textContent = entry.label;
    button.setAttribute("aria-pressed", String(state.filter === entry.id));
    button.addEventListener("click", () => {
      state.filter = entry.id;
      renderMenu();
    });
    tabs.appendChild(button);
  });
}

function renderPanels() {
  const panels = document.getElementById("menuPanels");
  if (!panels) return;
  panels.innerHTML = "";

  const visible = state.filter === "all" ? CATEGORIES : CATEGORIES.filter((category) => category.id === state.filter);

  visible.forEach((category) => {
    const dishes = DISHES.filter((dish) => dish.category === category.id);
    if (!dishes.length) return;

    const panel = document.createElement("section");
    panel.className = "menu-panel";
    panel.dataset.category = category.id;
    panel.setAttribute("aria-label", getLang() === "ar" ? category.ar : category.en);

    const heading = document.createElement("h3");
    heading.className = "menu-panel__title";
    heading.textContent = getLang() === "ar" ? category.ar : category.en;
    panel.appendChild(heading);

    const grid = document.createElement("div");
    grid.className = "menu-grid";
    dishes.forEach((dish) => grid.appendChild(dishRow(dish)));
    panel.appendChild(grid);

    panels.appendChild(panel);
  });

  if (!panels.children.length) {
    const empty = document.createElement("p");
    empty.className = "menu-empty";
    empty.textContent = t("menu.empty");
    panels.appendChild(empty);
  }
}

function renderCount() {
  const count = document.getElementById("menuCount");
  if (!count) return;
  const shown = state.filter === "all"
    ? DISHES.length
    : DISHES.filter((dish) => dish.category === state.filter).length;
  count.textContent = dishCountLabel(shown).replace("%n", shown);
}

/* Arabic counts in fives: 0, 1, 2, 3-10 and 11+. */
function dishCountLabel(n) {
  if (n === 0) return t("menu.countZero");
  if (n === 1) return t("menu.countOne");
  if (n === 2) return t("menu.countTwo");
  if (n <= 10) return t("menu.countFew");
  return t("menu.count");
}

export function renderMenu() {
  if (state.filter !== "all" && !CATEGORIES.some((category) => category.id === state.filter)) {
    state.filter = "all";
  }
  renderTabs();
  renderPanels();
  renderCount();
}
