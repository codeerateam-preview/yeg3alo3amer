/* ==========================================================================
   Floating controls (WhatsApp, back to top).
   They sit in a corner of the viewport, so a card's own action row can slide
   underneath them. Whenever that happens the floating control steps out of
   the way, so it never covers a price or an order button.
   ========================================================================== */

const SAFE_GAP = 14;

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

  let frame = 0;

  const check = () => {
    frame = 0;
    const boxes = [...document.querySelectorAll("[data-fab-avoid]")]
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0);

    floats.forEach((el) => {
      const own = el.getBoundingClientRect();
      const inactive = el.classList.contains("to-top") && !el.classList.contains("is-visible");
      el.classList.toggle("is-away", !inactive && boxes.some((box) => clashes(own, box)));
    });
  };

  const schedule = () => {
    if (frame) return;
    frame = window.requestAnimationFrame(check);
  };

  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule, { passive: true });
  check();
}
