/* ==========================================================================
   Reviews — data layer, state and the section UI.

   The section is built from records, not from fixed markup: the average, the
   count, the order and the number of cards on screen are all computed from
   whatever fetchReviews() returns. To connect a backend later, replace the
   body of fetchReviews() with a real request that resolves to the same record
   shape ({ id, date, stars, nameAr, nameEn, ar, en }) — nothing else changes.

   The data source can be made to fail on purpose so the error path can be
   exercised in QA: ?reviews=error (rejects), ?reviews=empty (no records),
   ?reviews=slow (slow response, shows the loading state for longer).
   ========================================================================== */

import { reviews as storedReviews } from "./store.js?v=r12110725";
import { getLang, t } from "./i18n.js?v=r12110725";
import { initReveal } from "./reveal.js?v=r12110725";

const PAGE_SIZE = 4;
const CLAMP_LIMIT = 150;

const state = {
  sort: "newest",
  shown: PAGE_SIZE,
  items: null,
  status: "idle",
  expanded: new Set(),
};

/* ---------- data ---------- */

function qaMode() {
  try {
    return new URLSearchParams(window.location.search).get("reviews") || "";
  } catch (error) {
    return "";
  }
}

/**
 * Resolve the review records. Async on purpose: this is the seam a backend
 * slots into, and the UI already handles waiting, failing and retrying.
 */
export function fetchReviews() {
  const mode = qaMode();
  const delay = mode === "slow" ? 1600 : 220;
  return new Promise((resolve, reject) => {
    window.setTimeout(() => {
      if (mode === "error") {
        reject(new Error("reviews-unavailable"));
        return;
      }
      if (mode === "empty") {
        resolve([]);
        return;
      }
      resolve(storedReviews().slice());
    }, delay);
  });
}

function statsOf(items) {
  if (!items || !items.length) return null;
  const total = items.reduce((sum, review) => sum + Number(review.stars || 0), 0);
  return { average: Math.round((total / items.length) * 10) / 10, count: items.length };
}

function sorted() {
  const items = state.items || [];
  const byDate = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
  if (state.sort === "highest") {
    return items.slice().sort((a, b) => Number(b.stars) - Number(a.stars) || byDate(a, b));
  }
  return items.slice().sort(byDate);
}

/* ---------- formatting ---------- */

function countLabel(n) {
  if (getLang() === "en") return n === 1 ? "1 review" : `${n} reviews`;
  if (n === 0) return t("reviews.countZero");
  if (n === 1) return t("reviews.countOne");
  if (n === 2) return t("reviews.countTwo");
  if (n <= 10) return t("reviews.countFew").replace("%n", n);
  return t("reviews.countMany").replace("%n", n);
}

function formatDate(iso) {
  const lang = getLang() === "en" ? "en-GB" : "ar-EG-u-nu-latn";
  try {
    return new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", year: "numeric" })
      .format(new Date(`${iso}T12:00:00`));
  } catch (error) {
    return iso;
  }
}

/** Five stars for a value that may land between two of them. */
function starsMarkup(value, label) {
  const star = (opacity) => `<svg class="icon" aria-hidden="true" style="opacity:${opacity}"><use href="#i-star"></use></svg>`;
  const marks = Array.from({ length: 5 }, (_, index) => {
    const rest = value - index;
    if (rest >= 0.75) return star(1);
    if (rest >= 0.25) {
      return `<span class="star-half">${star(0.28)}<span class="star-half__fill">${star(1)}</span></span>`;
    }
    return star(0.28);
  }).join("");
  return `<span class="review__stars" role="img" aria-label="${label}">${marks}</span>`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/* ---------- rendering ---------- */

function summaryMarkup(stats) {
  if (!stats) return "";
  const outOf = getLang() === "en" ? `out of 5` : `من 5`;
  const label = `${stats.average} ${outOf}`;
  return `
    <div class="reviews-score">
      <span class="reviews-score__value">${stats.average}</span>
      <span class="reviews-score__meta">
        ${starsMarkup(stats.average, label)}
        <span class="reviews-score__count">${escapeHtml(countLabel(stats.count))}</span>
      </span>
    </div>
  `;
}

function sortMarkup() {
  const options = [
    { value: "newest", label: t("reviews.sortNewest") },
    { value: "highest", label: t("reviews.sortHighest") },
  ]
    .map((option) => `<option value="${option.value}"${state.sort === option.value ? " selected" : ""}>${escapeHtml(option.label)}</option>`)
    .join("");
  return `
    <label class="reviews-sort">
      <span class="reviews-sort__label">${t("reviews.sortLabel")}</span>
      <select id="reviewsSort" class="reviews-sort__select">${options}</select>
    </label>
  `;
}

function cardMarkup(review, index) {
  const lang = getLang();
  const name = lang === "ar" ? review.nameAr : review.nameEn;
  const text = lang === "ar" ? review.ar : review.en;
  const isLong = text.length > CLAMP_LIMIT;
  const isOpen = state.expanded.has(review.id);
  const body = `
    <div class="review__top">
      ${starsMarkup(Number(review.stars), `${review.stars} ${t("reviews.stars")}`)}
      <time class="review__date" datetime="${review.date}">${formatDate(review.date)}</time>
    </div>
    <p class="review__text${isLong && !isOpen ? " is-clamped" : ""}" id="review-text-${review.id}">${escapeHtml(text)}</p>
    ${isLong ? `<button type="button" class="review__toggle" data-review-toggle="${review.id}" aria-expanded="${isOpen}" aria-controls="review-text-${review.id}">${isOpen ? t("reviews.readLess") : t("reviews.readMore")}</button>` : ""}
    <div class="review__author">
      <span class="review__avatar" aria-hidden="true">${escapeHtml(name.trim().charAt(0))}</span>
      <span class="review__name">${escapeHtml(name)}</span>
    </div>
  `;
  return `
    <article class="review" data-reveal style="--reveal-delay:${index * 60}ms">${body}</article>
  `;
}

function progressMarkup(total, shown) {
  if (total <= PAGE_SIZE) return "";
  return t("reviews.showing").replace("%shown", Math.min(shown, total)).replace("%total", total);
}

function renderInto(app) {
  const items = state.items || [];
  const stats = statsOf(items);
  const visible = sorted().slice(0, state.shown);
  const total = items.length;

  if (state.status === "loading") {
    app.innerHTML = `
      <div class="reviews-skeleton" role="status" aria-live="polite">
        <p class="reviews-skeleton__text">${t("reviews.loading")}</p>
        <div class="reviews-grid" aria-hidden="true">
          ${Array.from({ length: 3 }, () => '<div class="review review--skeleton"><span></span><span></span><span></span></div>').join("")}
        </div>
      </div>
    `;
    return;
  }

  if (state.status === "error") {
    app.innerHTML = `
      <div class="reviews-state reviews-state--error" role="alert">
        <h3 class="reviews-state__title">${t("reviews.errorTitle")}</h3>
        <p class="reviews-state__text">${t("reviews.errorText")}</p>
        <button type="button" class="btn btn--ghost" data-reviews-retry>${t("reviews.retry")}</button>
      </div>
    `;
    return;
  }

  if (state.status === "empty" || !total) {
    app.innerHTML = `
      <div class="reviews-state reviews-state--empty">
        <h3 class="reviews-state__title">${t("reviews.emptyTitle")}</h3>
        <p class="reviews-state__text">${t("reviews.emptyText")}</p>
      </div>
    `;
    return;
  }

  const remaining = total - visible.length;
  app.innerHTML = `
    <div class="reviews-top">
      ${summaryMarkup(stats)}
      ${sortMarkup()}
    </div>
    <div class="reviews-grid" id="reviewsGrid">
      ${visible.map((review, index) => cardMarkup(review, index)).join("")}
    </div>
    <div class="reviews-foot">
      <p class="reviews-progress" id="reviewsProgress" aria-live="polite">${progressMarkup(total, state.shown)}</p>
      ${remaining > 0
        ? `<button type="button" class="btn btn--ghost reviews-more" data-reviews-more>${t("reviews.loadMore")}</button>`
        : `<p class="reviews-end">${t("reviews.allShown")}</p>`}
    </div>
  `;

  /* Cards are created after the page's first reveal pass, so hand the new
     nodes to the observer or they would stay at opacity 0. */
  initReveal();
}

/** Publish the computed rating wherever the page states it. */
function publishStats() {
  const stats = statsOf(state.items);
  const hero = document.getElementById("heroRating");
  const why = document.getElementById("whyRatingText");
  /* With records, state the computed rating. With no records, say so. On a
     failed load, say nothing about the rating rather than claim there is none. */
  const fallback = state.status === "empty" ? t("reviews.noneYet") : t("hero.rating");
  if (hero) {
    hero.textContent = stats
      ? `${stats.average} ${getLang() === "en" ? "out of 5" : "من 5"} · ${countLabel(stats.count)}`
      : fallback;
  }
  if (why) {
    why.textContent = stats
      ? t("why.item1Text").replace("{count}", countLabel(stats.count))
      : fallback;
  }
}

async function load(app) {
  state.status = "loading";
  renderInto(app);
  try {
    const records = await fetchReviews();
    state.items = records;
    state.status = records.length ? "ready" : "empty";
  } catch (error) {
    state.items = [];
    state.status = "error";
  }
  state.shown = PAGE_SIZE;
  renderInto(app);
  publishStats();
}

/* ---------- public ---------- */

/** Bind the controls once. Delegated, so re-renders never lose a listener. */
export function initReviews() {
  const app = document.getElementById("reviewsApp");
  if (!app) return;

  app.addEventListener("click", (event) => {
    const more = event.target.closest("[data-reviews-more]");
    if (more) {
      state.shown += PAGE_SIZE;
      renderInto(app);
      const button = app.querySelector("[data-reviews-more]");
      if (button) button.focus();
      else app.querySelector(".reviews-end")?.scrollIntoView({ block: "nearest" });
      return;
    }

    const retry = event.target.closest("[data-reviews-retry]");
    if (retry) {
      load(app);
      return;
    }

    const toggle = event.target.closest("[data-review-toggle]");
    if (toggle) {
      const id = toggle.dataset.reviewToggle;
      if (state.expanded.has(id)) state.expanded.delete(id);
      else state.expanded.add(id);
      renderInto(app);
      app.querySelector(`[data-review-toggle="${id}"]`)?.focus();
    }
  });

  app.addEventListener("change", (event) => {
    if (!event.target.matches("#reviewsSort")) return;
    state.sort = event.target.value === "highest" ? "highest" : "newest";
    state.shown = PAGE_SIZE;
    renderInto(app);
    app.querySelector("#reviewsSort")?.focus();
  });
}

/** Re-paint for the current language without dropping state or refetching. */
export function renderReviews() {
  const app = document.getElementById("reviewsApp");
  if (!app) return;
  if (state.status === "idle") {
    load(app);
    return;
  }
  if (state.status === "ready" || state.status === "empty" || state.status === "error") {
    renderInto(app);
  }
  publishStats();
}
