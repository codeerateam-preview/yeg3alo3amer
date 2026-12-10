/* ==========================================================================
   عم عامر | Uncle Amer — the restaurant's host.
   The figure itself is inline SVG, so it is there before any script runs.
   This module adds the behaviour: a tap presents a dish and says a line, and
   the figure drifts slightly while the hero scrolls past.
   ========================================================================== */

import { t } from "./i18n.js?v=r12104400";

const LINES = ["amr.line1", "amr.line2", "amr.line3"];
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function initCharacter() {
  const root = document.querySelector("[data-character]");
  if (!root) return;

  const bubble = root.querySelector("[data-amr-bubble]");
  const greeting = () => t("amr.greeting");
  let turn = 0;
  let timer = 0;

  const serve = () => {
    root.classList.add("is-serving");
    if (bubble) bubble.textContent = t(LINES[turn % LINES.length]);
    turn += 1;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      root.classList.remove("is-serving");
      if (bubble) bubble.textContent = greeting();
    }, 2800);
  };

  root.addEventListener("click", serve);
  root.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    serve();
  });

  const hero = root.closest(".hero");
  if (!hero || reduceMotion()) return;

  let frame = 0;
  const onScroll = () => {
    if (frame) return;
    frame = window.requestAnimationFrame(() => {
      frame = 0;
      const rect = hero.getBoundingClientRect();
      const progress = Math.min(Math.max(-rect.top / Math.max(rect.height, 1), 0), 1);
      root.style.setProperty("--amr-shift", `${(progress * 24).toFixed(1)}px`);
    });
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}
