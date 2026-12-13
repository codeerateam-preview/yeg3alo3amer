/* ==========================================================================
   Floating controls (WhatsApp, back to top).
   They sit in a corner of the viewport, so an offer card can slide underneath
   them. Whenever that happens the floating control steps aside, so it never
   covers a card, its price or its order button.

   The check is throttled with timers rather than requestAnimationFrame: a
   backgrounded tab pauses animation frames, and a paused frame would leave
   the guard stuck. Timers still fire, so the state always settles.
   ========================================================================== */

const SAFE_GAP = 14;
const THROTTLE_MS = 80;
const SETTLE_MS = 110;

function clashes(a, b) {
  return !(
    a.right + SAFE_GAP <= b.left ||
    a.left - SAFE_GAP >= b.right ||
    a.bottom + SAFE_GAP <= b.top ||
    a.top - SAFE_GAP >= b.bottom
  );
}

export function initFloats() {
  const floats = [...document.querySelectorAll(".wa-float, .to-top")];
  if (!floats.length) return;

  let lastRun = 0;
  let settle = 0;

  const check = () => {
    // Menu rows too: an "add" button sits in the same corner the order pill
    // lives in, and a tap meant for the dish must never land on WhatsApp.
    const boxes = [...document.querySelectorAll("[data-fab-avoid], .dish-row")]
      .map((el) => el.getBoundingClientRect())
      .filter((rect) => rect.width > 0 && rect.height > 0);

    floats.forEach((el) => {
      const own = el.getBoundingClientRect();
      const inactive = el.classList.contains("to-top") && !el.classList.contains("is-visible");
      el.classList.toggle("is-away", !inactive && boxes.some((box) => clashes(own, box)));
    });
  };

  const schedule = () => {
    const now = Date.now();
    if (now - lastRun > THROTTLE_MS) {
      lastRun = now;
      check();
    }
    window.clearTimeout(settle);
    settle = window.setTimeout(() => {
      lastRun = Date.now();
      check();
    }, SETTLE_MS);
  };

  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule, { passive: true });
  check();
}
