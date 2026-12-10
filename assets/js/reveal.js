/* ==========================================================================
   Reveal — fade sections in as they enter the viewport, once each.
   Skipped entirely when the visitor prefers reduced motion.
   ========================================================================== */

let observer = null;
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function initReveal() {
  if (reduceMotion() || !("IntersectionObserver" in window)) {
    document.querySelectorAll("[data-reveal]").forEach((el) => el.classList.add("is-visible"));
    return;
  }

  observer ??= new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        obs.unobserve(entry.target);
      });
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
  );

  /* A language switch re-renders some sections; drop the old targets first. */
  observer.disconnect();
  document.querySelectorAll("[data-reveal]:not(.is-visible)").forEach((el) => observer.observe(el));
}
