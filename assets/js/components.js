/* ==========================================================================
   Components — featured dishes, offers, reviews and opening hours
   ========================================================================== */

import { DISHES, FEATURED, HOURS, OFFERS, REVIEWS } from "./data.js";
import { getLang, t } from "./i18n.js";

const lang = () => getLang();
const pick = (item, ar, en) => (lang() === "ar" ? item[ar] : item[en]);
const price = (value) => (lang() === "ar" ? `${value} ج.م` : `EGP ${value}`);

function dishById(id) {
  return DISHES.find((dish) => dish.id === id);
}

export function renderFeatured() {
  const grid = document.getElementById("featuredGrid");
  if (!grid) return;
  grid.innerHTML = "";

  FEATURED.forEach((entry, index) => {
    const dish = dishById(entry.dishId);
    if (!dish) return;
    const article = document.createElement("article");
    article.className = "card";
    article.dataset.reveal = "";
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

export function renderOffers() {
  const grid = document.getElementById("offersGrid");
  if (!grid) return;
  grid.innerHTML = "";

  OFFERS.forEach((offer, index) => {
    const article = document.createElement("article");
    article.className = `offer${offer.featured ? " offer--featured" : ""}`;
    article.dataset.reveal = "";
    article.style.setProperty("--reveal-delay", `${index * 70}ms`);
    const items = (lang() === "ar" ? offer.itemsAr : offer.itemsEn)
      .map((item) => `<li><svg class="icon" aria-hidden="true"><use href="#i-check"></use></svg><span>${item}</span></li>`)
      .join("");
    article.innerHTML = `
      <div class="offer__head">
        <h3 class="offer__title">${pick(offer, "ar", "en")}</h3>
        <span class="offer__people">${pick(offer, "peopleAr", "peopleEn")}</span>
      </div>
      <p class="offer__desc">${pick(offer, "descAr", "descEn")}</p>
      <ul class="offer__list">${items}</ul>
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

export function renderReviews() {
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

function cairoClock() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Cairo",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());

  const get = (type) => parts.find((part) => part.type === type)?.value ?? "";
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const dayIndex = weekdays.indexOf(get("weekday"));
  const hour = Number(get("hour")) % 24;
  const minute = Number(get("minute"));
  return { dayIndex, minutes: hour * 60 + minute };
}

function toMinutes(value) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function windowFor(dayIndex) {
  const hours = dayIndex === 5 ? HOURS.friday : HOURS.weekdays;
  return { open: toMinutes(hours.open), close: toMinutes(hours.close) };
}

export function isOpenNow() {
  const { dayIndex, minutes } = cairoClock();
  const today = windowFor(dayIndex);
  const yesterday = windowFor((dayIndex + 6) % 7);

  const inToday = minutes >= today.open && minutes < today.close;
  /* A window that ends after midnight still belongs to the day before. */
  const inLastNight = today.close > 1440 && minutes < today.close - 1440;
  const inYesterday = yesterday.close > 1440 && minutes < yesterday.close - 1440;

  return inToday || inLastNight || inYesterday;
}

export function renderHours() {
  const list = document.getElementById("hoursList");
  const status = document.getElementById("hoursStatus");
  const statusText = document.getElementById("hoursStatusText");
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

  if (status && statusText) {
    const open = isOpenNow();
    status.dataset.open = String(open);
    statusText.textContent = open ? t("hours.openNow") : t("hours.closedNow");
  }
}

export function renderComponents() {
  renderFeatured();
  renderOffers();
  renderReviews();
  renderHours();
}
