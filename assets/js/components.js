/* ==========================================================================
   Components — featured dishes, offers, reviews and opening hours
   ========================================================================== */

import { DISHES, FEATURED, HOURS, OFFERS, REVIEWS } from "./data.js?v=r12104600";
import { getLang, t } from "./i18n.js?v=r12104600";
import { isOpenNow } from "./hours.js?v=r12104600";

const lang = () => getLang();
const pick = (item, ar, en) => (lang() === "ar" ? item[ar] : item[en]);
const price = (value) => (lang() === "ar" ? `${value} ج.م` : `EGP ${value}`);

function dishById(id) {
  return DISHES.find((dish) => dish.id === id);
}

function renderFeatured() {
  const grid = document.getElementById("featuredGrid");
  if (!grid) return;
  grid.innerHTML = "";

  FEATURED.forEach((entry, index) => {
    const dish = dishById(entry.dishId);
    if (!dish) return;
    const article = document.createElement("article");
    article.className = "card";
    article.dataset.reveal = "";
    article.dataset.fabAvoid = "";
    article.style.setProperty("--reveal-delay", `${index * 70}ms`);
    article.innerHTML = `
      <div class="card__media">
        <img src="${entry.image}" alt="${pick(entry, "altAr", "altEn")}" width="1000" height="750" loading="lazy" decoding="async">
      </div>
      <div class="card__body">
        <h3 class="card__title">
          <span>${pick(dish, "ar", "en")}</span>
          <span class="card__price">${price(dish.price)}</span>
        </h3>
        <p class="card__text">${pick(dish, "descAr", "descEn")}</p>
      </div>
    `;
    grid.appendChild(article);
  });
}

function escapeAttribute(value) {
  return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function renderOffers() {
  const grid = document.getElementById("offersGrid");
  if (!grid) return;
  grid.innerHTML = "";

  OFFERS.forEach((offer, index) => {
    const article = document.createElement("article");
    article.className = `offer${offer.featured ? " offer--featured" : ""}`;
    article.dataset.reveal = "";
    article.dataset.fabAvoid = "";
    article.style.setProperty("--reveal-delay", `${index * 70}ms`);
    const items = (lang() === "ar" ? offer.itemsAr : offer.itemsEn)
      .map((item) => `<li><svg class="icon" aria-hidden="true"><use href="#i-check"></use></svg><span>${item}</span></li>`)
      .join("");
    const name = pick(offer, "ar", "en");
    const orderText = t("offer.message").replace("{offer}", name).replace("{price}", `${offer.price}`);
    const was = offer.wasPrice ? `<s class="offer__was">${offer.wasPrice}</s>` : "";
    article.innerHTML = `
      <div class="offer__media">
        <img src="${offer.image}" alt="${pick(offer, "imageAltAr", "imageAltEn")}" width="880" height="550" loading="lazy" decoding="async">
        ${offer.featured ? `<span class="offer__badge">${t("offers.badge")}</span>` : ""}
      </div>
      <div class="offer__body">
        <div class="offer__head">
          <h3 class="offer__title">${name}</h3>
          <span class="offer__people">${pick(offer, "peopleAr", "peopleEn")}</span>
        </div>
        <p class="offer__desc">${pick(offer, "descAr", "descEn")}</p>
        <ul class="offer__list">${items}</ul>
        <div class="offer__foot">
          <p class="offer__price">${was}<span class="offer__amount">${offer.price}</span><span class="offer__currency">${t("offer.currency")}</span></p>
          <a class="btn btn--sm" href="#" data-wa-link data-wa-offer="${escapeAttribute(orderText)}">
            <svg class="icon" aria-hidden="true"><use href="#i-whatsapp"></use></svg><span>${t("offer.order")}</span>
          </a>
        </div>
      </div>
    `;
    grid.appendChild(article);
  });
}

function stars(count) {
  return Array.from({ length: 5 }, (_, index) => {
    const filled = index < count;
    return `<svg class="icon" aria-hidden="true" style="opacity:${filled ? 1 : 0.28}"><use href="#i-star"></use></svg>`;
  }).join("");
}

function renderReviews() {
  const grid = document.getElementById("reviewsGrid");
  if (!grid) return;
  grid.innerHTML = "";

  REVIEWS.forEach((review, index) => {
    const article = document.createElement("article");
    article.className = "review";
    article.dataset.reveal = "";
    article.style.setProperty("--reveal-delay", `${index * 70}ms`);
    const name = pick(review, "nameAr", "nameEn");
    article.innerHTML = `
      <div class="review__stars" role="img" aria-label="${review.stars} ${t("reviews.stars")}">${stars(review.stars)}</div>
      <p class="review__text">${pick(review, "ar", "en")}</p>
      <div class="review__author">
        <span class="review__avatar" aria-hidden="true">${name.trim().charAt(0)}</span>
        <span>${name}</span>
      </div>
    `;
    grid.appendChild(article);
  });
}

/* ---------- Opening hours ---------- */

function renderHours() {
  const list = document.getElementById("hoursList");
  if (!list) return;

  list.innerHTML = "";
  [HOURS.weekdays, HOURS.friday].forEach((row) => {
    const wrapper = document.createElement("div");
    wrapper.className = "hours-row";
    const open = lang() === "ar" ? row.openLabelAr : row.openLabelEn;
    const close = lang() === "ar" ? row.closeLabelAr : row.closeLabelEn;
    wrapper.innerHTML = `
      <dt>${lang() === "ar" ? row.ar : row.en}</dt>
      <dd>${open}${t("hours.separator")}${close}</dd>
    `;
    list.appendChild(wrapper);
  });

  refreshHoursStatus();
}

/** Recompute the open/closed badge. Safe to call on a timer; `now` lets a test pin the clock. */
export function refreshHoursStatus(now = new Date()) {
  const status = document.getElementById("hoursStatus");
  const statusText = document.getElementById("hoursStatusText");
  if (!status || !statusText) return;

  try {
    const open = isOpenNow(now);
    status.dataset.open = String(open);
    statusText.textContent = open ? t("hours.openNow") : t("hours.closedNow");
    status.hidden = false;
  } catch (error) {
    /* If the Cairo clock cannot be read, show no claim at all rather than a wrong one. */
    status.hidden = true;
  }
}

export function renderComponents() {
  renderFeatured();
  renderOffers();
  renderReviews();
  renderHours();
}
