/* ==========================================================================
   app.js — the shell: session, routing, sidebar, top bar, drawer.
   Screens live in views/*.js and are swapped into #viewHost; the shell is
   built once so navigation never steals focus or re-flows the page.
   ========================================================================== */

import { h, icon, clear, mount, toast, confirmAction, openLayer } from "./ui.js?v=r12121500";
import { t, getLang, setLang } from "./i18n.js?v=r12121500";
import * as api from "./api.js?v=r12121500";
import { renderOverview } from "./views/overview.js?v=r12121500";
import { renderMenu, renderCategories, renderOffers, renderGallery } from "./views/catalog.js?v=r12121500";
import { renderOrders, renderReservations, renderReviews } from "./views/intake.js?v=r12121500";
import { renderSettings, renderOrderingSettings } from "./views/settings.js?v=r12121500";
import { renderActivity } from "./views/activity.js?v=r12121500";

const ROUTES = [
  { id: "overview", group: "navMain", label: "overview", icon: "grid", render: renderOverview },
  { id: "menu", group: "navContent", label: "menu", icon: "book", render: renderMenu },
  { id: "categories", group: "navContent", label: "categories", icon: "layers", render: renderCategories },
  { id: "offers", group: "navContent", label: "offers", icon: "tag", render: renderOffers },
  { id: "gallery", group: "navContent", label: "gallery", icon: "image", render: renderGallery },
  { id: "orders", group: "navOps", label: "orders", icon: "receipt", render: renderOrders, badge: "ordersNew" },
  { id: "reservations", group: "navOps", label: "reservations", icon: "calendar", render: renderReservations, badge: "reservationsPending" },
  { id: "reviews", group: "navOps", label: "reviews", icon: "star", render: renderReviews },
  { id: "settings", group: "navConfig", label: "settings", icon: "settings", render: renderSettings },
  { id: "ordering-settings", group: "navConfig", label: "orderingSettings", icon: "sliders", render: renderOrderingSettings },
  { id: "activity", group: "navConfig", label: "activity", icon: "history", render: renderActivity },
];

const GROUP_LABEL = { navMain: "navMain", navContent: "navContent", navOps: "navOps", navConfig: "navConfig" };

const shell = {
  root: null,
  viewHost: null,
  navHost: null,
  title: null,
  sidebar: null,
  overlay: null,
  counts: null,
  current: null,
  notifications: 0,
};

/* ---------- routing ---------- */

function routeFromHash() {
  const raw = (location.hash || "").replace(/^#\/?/, "").trim();
  const found = ROUTES.find((route) => route.id === raw);
  return found ? found.id : "overview";
}

function navigate(id, { replace = false } = {}) {
  const hash = `#/${id}`;
  if (replace) history.replaceState(null, "", hash);
  else if (location.hash !== hash) { location.hash = hash; return; }
  renderRoute(id);
}

/* ---------- theme & language ---------- */

const themeNow = () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem("y3a-admin-theme", theme); } catch { /* private mode */ }
  const button = document.getElementById("themeToggle");
  if (button) {
    button.setAttribute("aria-pressed", String(theme === "dark"));
    button.setAttribute("aria-label", theme === "dark" ? t("toLight") : t("toDark"));
    mount(button, icon(theme === "dark" ? "sun" : "moon"));
  }
}

function applyLang(lang) {
  setLang(lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "en" ? "ltr" : "rtl";
  try { localStorage.setItem("y3a-admin-lang", lang); } catch { /* private mode */ }
  buildShell();
  renderRoute(shell.current || routeFromHash());
}

/* ---------- sign-in ---------- */

function renderLogin(message = "") {
  const app = document.getElementById("app");
  const email = h("input", { type: "email", name: "email", autocomplete: "username", required: true, dir: "ltr", placeholder: "name@example.com" });
  const password = h("input", { type: "password", name: "password", autocomplete: "current-password", required: true, dir: "ltr" });
  const errorBox = h("div", { class: "field is-invalid", hidden: !message }, message ? h("div", { class: "error" }, icon("alert"), h("span", {}, message)) : null);
  const submit = h("button", { class: "btn btn--primary btn--block", type: "submit" }, icon("logout"), h("span", {}, t("signIn")));

  const form = h("form", {
    class: "login-form",
    onsubmit: async (event) => {
      event.preventDefault();
      errorBox.hidden = true;
      submit.disabled = true;
      mount(submit, h("span", { class: "spinner" }), h("span", {}, t("loading")));
      try {
        await api.signIn(email.value.trim(), password.value);
        await boot();
      } catch (error) {
        const text = error?.status === 429 ? t("tooMany") : t("wrongLogin");
        errorBox.hidden = false;
        mount(errorBox, h("div", { class: "error" }, icon("alert"), h("span", {}, text)));
        password.value = "";
        submit.disabled = false;
        mount(submit, icon("logout"), h("span", {}, t("signIn")));
      }
    },
  },
    h("div", { class: "field" }, h("label", { class: "label", for: "loginEmail" }, t("email")), email),
    h("div", { class: "field" }, h("label", { class: "label", for: "loginPassword" }, t("password")), password),
    errorBox,
    submit,
  );
  email.id = "loginEmail";
  password.id = "loginPassword";

  mount(app, h("div", { class: "login-wrap" },
    h("div", { class: "login-card" },
      h("div", { class: "login-brand" },
        h("span", { class: "brand-mark" }, "ي ع"),
        h("div", {}, h("div", { class: "login-title" }, t("appName")), h("div", { class: "login-sub" }, t("panel")))),
      h("div", {}, h("p", { class: "muted small" }, t("signInHint"))),
      form,
      h("div", { class: "login-foot" }, icon("shield"), h("span", {}, getLang() === "en" ? "Admin only. Every request is checked on the server." : "الصفحة دي للمشرف بس، وكل طلب بيتحقق منه على السيرفر.")),
      h("div", { class: "row" },
        h("button", { class: "btn btn--ghost btn--sm", type: "button", onclick: () => applyLang(getLang() === "ar" ? "en" : "ar") }, icon("globe"), h("span", {}, getLang() === "ar" ? "English" : "العربية")),
        h("a", { class: "btn btn--ghost btn--sm", href: "../index.html" }, icon("external"), h("span", {}, t("siteLink"))),
      ),
    )));
  setTimeout(() => email.focus(), 60);
}

/* ---------- shell ---------- */

function buildShell() {
  const app = document.getElementById("app");
  shell.counts = api.state.counts || shell.counts;

  const navHost = h("nav", { class: "sidebar__nav", "aria-label": t("menuDrawer") });
  const title = h("div", { class: "topbar__title" }, t("overview"));
  const overlay = h("div", { class: "overlay", onclick: () => closeNav() });
  const sidebar = h("aside", { class: "sidebar", id: "sidebar" },
    h("div", { class: "sidebar__brand" },
      h("span", { class: "brand-mark" }, "ي ع"),
      h("div", { class: "brand-text" },
        h("div", { class: "brand-name" }, t("appName")),
        h("div", { class: "brand-sub" }, t("panel")))),
    navHost,
    h("div", { class: "sidebar__foot" },
      h("a", { class: "nav-item", href: "../index.html", target: "_blank", rel: "noopener" }, icon("external"), h("span", {}, t("siteLink"))),
      h("button", { class: "nav-item", type: "button", onclick: () => signOutNow() }, icon("logout"), h("span", {}, t("signOut"))),
    ),
  );

  const viewHost = h("div", { class: "content", id: "viewHost" });

  const topbar = h("header", { class: "topbar" },
    h("div", { class: "topbar__lead" },
      h("button", {
        class: "icon-btn", type: "button", id: "navToggle", "aria-label": t("openNav"),
        "aria-controls": "sidebar", "aria-expanded": "false",
        onclick: () => toggleNav(),
      }, icon("menu")),
      h("div", { class: "topbar__titles" },
        h("div", { class: "topbar__eyebrow" }, t("admin")),
        title),
    ),
    h("div", { class: "topbar__actions" },
      notificationsButton(),
      h("button", {
        class: "icon-btn", type: "button", id: "themeToggle",
        "aria-pressed": String(themeNow() === "dark"),
        "aria-label": themeNow() === "dark" ? t("toLight") : t("toDark"),
        onclick: () => applyTheme(themeNow() === "dark" ? "light" : "dark"),
      }, icon(themeNow() === "dark" ? "sun" : "moon")),
      h("button", {
        class: "icon-btn", type: "button", "aria-label": getLang() === "ar" ? "English" : "العربية",
        onclick: () => applyLang(getLang() === "ar" ? "en" : "ar"),
      }, h("span", { style: { fontWeight: "800", fontSize: "12px", letterSpacing: "0.04em" } }, getLang() === "ar" ? "EN" : "ع")),
      accountButton(),
    ),
  );

  shell.sidebar = sidebar;
  shell.overlay = overlay;
  shell.navHost = navHost;
  shell.viewHost = viewHost;
  shell.title = title;

  mount(app, h("div", { class: "shell" }, sidebar, h("div", { class: "main-col" }, topbar, viewHost)), overlay);
  paintNav();
}

function paintNav() {
  clear(shell.navHost);
  let lastGroup = null;
  for (const route of ROUTES) {
    if (route.group !== lastGroup) {
      lastGroup = route.group;
      shell.navHost.append(h("div", { class: "sidebar__group" }, t(GROUP_LABEL[route.group])));
    }
    const count = route.badge ? Number(shell.counts?.[route.badge] || 0) : 0;
    shell.navHost.append(h("button", {
      class: "nav-item", type: "button", dataset: { route: route.id },
      "aria-current": shell.current === route.id ? "page" : null,
      onclick: () => { closeNav(); navigate(route.id); },
    },
      icon(route.icon),
      h("span", {}, t(route.label)),
      count > 0 ? h("span", { class: `nav-item__count${route.badge === "reservationsPending" ? " nav-item__count--muted" : ""}` }, String(count)) : null,
    ));
  }
}

function toggleNav(force) {
  const open = force ?? !shell.sidebar.classList.contains("is-open");
  shell.sidebar.classList.toggle("is-open", open);
  shell.overlay.classList.toggle("is-open", open);
  document.getElementById("navToggle")?.setAttribute("aria-expanded", String(open));
  document.getElementById("navToggle")?.setAttribute("aria-label", open ? t("closeNav") : t("openNav"));
  document.body.style.overflow = open ? "hidden" : "";
}
function closeNav() { toggleNav(false); }

/* ---------- top bar menus ---------- */

let openMenuEl = null;

function closeMenus() {
  if (openMenuEl) { openMenuEl.remove(); openMenuEl = null; }
}

function notificationsButton() {
  const button = h("button", {
    class: "icon-btn menu-anchor", type: "button", id: "notifButton",
    "aria-label": t("notifications"), "aria-haspopup": "menu",
    onclick: (event) => { event.stopPropagation(); toggleNotifications(button); },
  }, icon("bell"));
  return button;
}

function toggleNotifications(anchor) {
  const wasOpen = openMenuEl?.dataset.menu === "notif";
  closeMenus();
  if (wasOpen) return;
  const counts = shell.counts || {};
  const rows = [
    { key: "notifOrders", value: counts.ordersNew, route: "orders", icon: "receipt" },
    { key: "notifRes", value: counts.reservationsPending, route: "reservations", icon: "calendar" },
    { key: "notifReviews", value: Math.max(0, (counts.reviews || 0) - (counts.reviewsPublished || 0)), route: "reviews", icon: "star" },
  ].filter((row) => Number(row.value) > 0);

  const panel = h("div", { class: "dropdown", role: "menu", dataset: { menu: "notif" } },
    h("div", { class: "dropdown__head" }, h("span", {}, t("notifications")), rows.length ? h("span", { class: "badge badge--warn" }, String(rows.length)) : null),
    rows.length
      ? rows.map((row) => h("button", {
          class: "dropdown__item", type: "button", role: "menuitem",
          onclick: () => { closeMenus(); navigate(row.route); },
        }, icon(row.icon), h("span", {}, t(row.key)), h("span", { class: "right badge badge--warn" }, String(row.value))))
      : h("div", { class: "dropdown__item", role: "menuitem" }, icon("check"), h("span", {}, t("noNotifications"))),
  );
  anchor.parentElement.append(panel);
  openMenuEl = panel;
  const dot = anchor.querySelector(".badge-dot");
  if (dot) dot.remove();
}

function accountButton() {
  return h("button", {
    class: "icon-btn menu-anchor", type: "button", id: "accountButton",
    "aria-label": t("accountMenu"), "aria-haspopup": "menu",
    onclick: (event) => { event.stopPropagation(); toggleAccount(event.currentTarget); },
  }, icon("user"));
}

function toggleAccount(anchor) {
  const wasOpen = openMenuEl?.dataset.menu === "account";
  closeMenus();
  if (wasOpen) return;
  const email = api.state.user?.email || "";
  const panel = h("div", { class: "dropdown dropdown--sm", role: "menu", dataset: { menu: "account" } },
    h("div", { class: "dropdown__head" }, h("div", {}, h("div", { class: "tiny muted" }, t("signedInAs")), h("div", { class: "truncate strong small", dir: "ltr" }, email))),
    h("button", { class: "dropdown__item", type: "button", role: "menuitem", onclick: () => { closeMenus(); navigate("settings", { replace: false }); setTimeout(() => document.querySelector('[data-tab="system"]')?.click(), 120); } },
      icon("key"), h("span", {}, t("changePassword"))),
    h("a", { class: "dropdown__item", role: "menuitem", href: "../index.html", target: "_blank", rel: "noopener" }, icon("external"), h("span", {}, t("siteLink"))),
    h("div", { class: "dropdown__sep" }),
    h("button", { class: "dropdown__item", type: "button", role: "menuitem", onclick: () => signOutNow() }, icon("logout"), h("span", {}, t("signOut"))),
  );
  anchor.parentElement.append(panel);
  openMenuEl = panel;
}

document.addEventListener("click", (event) => {
  if (!event.target.closest(".menu-anchor") && !event.target.closest(".dropdown")) closeMenus();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") { closeMenus(); if (shell.sidebar?.classList.contains("is-open")) closeNav(); }
});
window.addEventListener("resize", () => {
  if (window.innerWidth > 1023 && shell.sidebar?.classList.contains("is-open")) closeNav();
});

/* ---------- view rendering ---------- */

async function renderRoute(id) {
  const route = ROUTES.find((entry) => entry.id === id) || ROUTES[0];
  shell.current = route.id;
  if (!shell.viewHost) return;
  shell.title.textContent = t(route.label);
  document.title = `${t(route.label)} — ${t("appName")}`;
  shell.navHost.querySelectorAll(".nav-item[data-route]").forEach((button) => {
    if (button.dataset.route === route.id) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  closeMenus();
  try {
    const node = await route.render({ navigate, refreshCounts });
    mount(shell.viewHost, node);
    shell.viewHost.scrollTo?.({ top: 0 });
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
  } catch (error) {
    if (error?.status === 401) return;
    mount(shell.viewHost, h("div", { class: "card" },
      h("div", { class: "empty-state error-state" },
        h("div", { class: "empty-state__icon" }, icon("alert")),
        h("h3", {}, t("loadFailed")),
        h("p", {}, error.message || t("failed")),
        h("button", { class: "btn", type: "button", onclick: () => renderRoute(route.id) }, icon("refresh"), h("span", {}, t("retry"))))));
  }
}

async function refreshCounts() {
  try {
    const data = await api.overview();
    shell.counts = data.counts;
    paintNav();
    const button = document.getElementById("notifButton");
    if (button) {
      const total = Number(data.counts.ordersNew || 0) + Number(data.counts.reservationsPending || 0)
        + Math.max(0, Number(data.counts.reviews || 0) - Number(data.counts.reviewsPublished || 0));
      const existing = button.querySelector(".badge-dot");
      if (total > 0 && !existing) button.append(h("span", { class: "badge-dot" }));
      if (total === 0 && existing) existing.remove();
      button.setAttribute("aria-label", total > 0 ? `${t("notifications")} (${total})` : t("notifications"));
    }
    return data.counts;
  } catch {
    return null;
  }
}

/* ---------- session ---------- */

async function signOutNow() {
  const ok = await confirmAction({
    title: t("signOut"),
    message: getLang() === "en" ? "You will need your password to come back in." : "هتحتاج كلمة المرور تاني للدخول.",
    confirmLabel: t("signOut"), danger: false,
  });
  if (!ok) return;
  await api.signOut();
  renderLogin();
}

async function boot() {
  const user = api.state.user || (await api.restoreSession());
  if (!user) { renderLogin(); return; }
  api.state.user = user;
  buildShell();
  const id = routeFromHash();
  await renderRoute(id);
  refreshCounts();
}

api.handleSignedOut(() => {
  renderLogin(t("signedOut"));
  toast(t("signedOut"), "bad");
});

window.addEventListener("hashchange", () => {
  if (!api.state.user) return;
  renderRoute(routeFromHash());
});

boot();
