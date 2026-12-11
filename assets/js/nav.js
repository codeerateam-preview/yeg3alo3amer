/* ==========================================================================
   Navigation — sticky header state, mobile drawer, active section, back to top
   ========================================================================== */

import { t } from "./i18n.js?v=r12110720";

const FOCUSABLE = 'a[href], button:not([disabled])';

export function initHeader() {
  const header = document.getElementById("siteHeader");
  if (!header) return;
  const onScroll = () => header.classList.toggle("is-stuck", window.scrollY > 8);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
}

/** Keep the menu button's label in step with the drawer and the language. */
export function refreshNavLabel() {
  const drawer = document.getElementById("mobileNav");
  const openBtn = document.getElementById("navToggle");
  if (!drawer || !openBtn) return;
  openBtn.setAttribute("aria-label", t(drawer.classList.contains("is-open") ? "nav.close" : "nav.open"));
}

export function initMobileNav() {
  const drawer = document.getElementById("mobileNav");
  const openBtn = document.getElementById("navToggle");
  const closeBtn = document.getElementById("navClose");
  if (!drawer || !openBtn || !closeBtn) return;

  let lastFocus = null;

  const open = () => {
    lastFocus = document.activeElement;
    drawer.classList.add("is-open");
    document.body.classList.add("is-locked");
    openBtn.setAttribute("aria-expanded", "true");
    openBtn.setAttribute("aria-label", t("nav.close"));
    /* The drawer is display:none until the class lands, and focus() on a hidden
       element does nothing, so force a layout read first. */
    void drawer.offsetHeight;
    const first = drawer.querySelector(FOCUSABLE);
    if (first) first.focus();
  };

  const close = () => {
    drawer.classList.remove("is-open");
    document.body.classList.remove("is-locked");
    openBtn.setAttribute("aria-expanded", "false");
    openBtn.setAttribute("aria-label", t("nav.open"));
    if (lastFocus instanceof HTMLElement) lastFocus.focus();
  };

  openBtn.addEventListener("click", open);
  closeBtn.addEventListener("click", close);
  drawer.querySelectorAll("[data-nav-link]").forEach((link) => {
    link.addEventListener("click", close);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && drawer.classList.contains("is-open")) close();
    if (event.key !== "Tab" || !drawer.classList.contains("is-open")) return;
    const items = [...drawer.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  window.matchMedia("(min-width: 900px)").addEventListener("change", (event) => {
    if (event.matches && drawer.classList.contains("is-open")) close();
  });
}

export function initActiveSection() {
  const links = [...document.querySelectorAll('.primary-nav a[href^="#"]')];
  if (!links.length || !("IntersectionObserver" in window)) return;
  const sections = links
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        links.forEach((link) => {
          const match = link.getAttribute("href") === `#${entry.target.id}`;
          if (match) link.setAttribute("aria-current", "true");
          else link.removeAttribute("aria-current");
        });
      });
    },
    { rootMargin: "-45% 0px -50% 0px" }
  );

  sections.forEach((section) => observer.observe(section));
}

export function initBackToTop() {
  const button = document.getElementById("toTop");
  if (!button) return;
  const toggle = () => button.classList.toggle("is-visible", window.scrollY > 600);
  toggle();
  window.addEventListener("scroll", toggle, { passive: true });
  button.addEventListener("click", () => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    const brand = document.querySelector(".brand");
    if (brand) brand.focus({ preventScroll: true });
  });
}
