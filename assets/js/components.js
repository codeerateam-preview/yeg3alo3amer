/* ==========================================================================
   Components — featured dishes, offers, reviews and opening hours
   ========================================================================== */

import { FEATURED } from "./data.js?v=r12121530";
import { menu as allDishes, offers as allOffers, settings, canOrder, canReserve } from "./store.js?v=r12121530";
import { addToCart } from "./cart.js?v=r12121530";
import { getLang, t } from "./i18n.js?v=r12121530";
import { isOpenNow } from "./hours.js?v=r12121530";

const lang = () => getLang();
const pick = (item, ar, en) => (lang() === "ar" ? item[ar] : item[en]);
const price = (value) => (lang() === "ar" ? `${value} ج.م` : `EGP ${value}`);

/* The dashboard stores menu ids with a "dish_" prefix (dish_mixgrill); the
   bundled content ships them bare (mixgrill). Match either spelling, so the
   featured row still finds its dishes once the page is reading from the
   backend — otherwise every lookup misses and the section renders empty. */
function dishById(id) {
  const dishes = allDishes();
  const bare = (value) => String(value).replace(/^dish_/, "");
  return dishes.find((dish) => dish.id === id)
    || dishes.find((dish) => bare(dish.id) === bare(id));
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
    article.style.setProperty("--reveal-delay", `${index * 70}ms`);
    article.innerHTML = `
      <div class="card__media">
        <img src="${dish.image || entry.image}" alt="${pick(entry, "altAr", "altEn")}" width="1000" height="750" loading="lazy" decoding="async">
      </div>
      <div class="card__body">
        <h3 class="card__title">
          <span>${pick(dish, "ar", "en")}</span>
          <span class="card__price">${price(dish.price)}</span>
        </h3>
        <p class="card__text">${pick(dish, "descAr", "descEn")}</p>
      </div>
    `;
    revealWhenReady(article);
    grid.appendChild(article);
  });
}

/* A photo that is still arriving paints in pieces, and a half-painted picture
   inside a fixed frame reads as a picture that does not fill its frame. So a
   photo that is not ready yet is held invisible over the tile's sheen, and
   fades in whole. Anything already cached is shown at once, and a photo that
   fails to load is never left hidden. */
function revealWhenReady(scope) {
  scope.querySelectorAll("img").forEach((img) => {
    const show = () => img.classList.remove("is-loading");
    if (img.complete && img.naturalWidth) return;
    img.classList.add("is-loading");
    img.addEventListener("load", show, { once: true });
    img.addEventListener("error", show, { once: true });
  });
}

function escapeAttribute(value) {
  return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function renderOffers() {
  const grid = document.getElementById("offersGrid");
  if (!grid) return;
  grid.innerHTML = "";

  allOffers().forEach((offer, index) => {
    const article = document.createElement("article");
    article.className = `offer${offer.featured ? " offer--featured" : ""}`;
    article.dataset.reveal = "";
    article.dataset.fabAvoid = "";
    article.style.setProperty("--reveal-delay", `${index * 70}ms`);
    const items = (lang() === "ar" ? offer.itemsAr : offer.itemsEn)
      .map((item) => `<li><svg class="icon" aria-hidden="true"><use href="#i-check"></use></svg><span>${item}</span></li>`)
      .join("");
    const name = pick(offer, "ar", "en");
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
          <p class="offer__price"><span class="offer__amount">${offer.price}</span><span class="offer__currency">${t("offer.currency")}</span></p>
          ${canOrder()
            ? `<button type="button" class="btn btn--sm" data-add-offer="${offer.id}" data-name="${escapeAttribute(name)}" data-price="${offer.price}">
                 <svg class="icon" aria-hidden="true"><use href="#i-whatsapp"></use></svg><span>${t("offer.add")}</span>
               </button>`
            : canReserve()
              ? `<a class="btn btn--sm" href="#booking" data-goto-booking>${t("dish.reserve")}</a>`
              : ""}
        </div>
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
  const hours = settings().hours || {};
  [hours.weekdays, hours.friday].filter(Boolean).forEach((row) => {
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
  renderHours();
  bindOfferActions();
}

function bindOfferActions() {
  const grid = document.getElementById("offersGrid");
  if (!grid || grid.dataset.bound) return;
  grid.dataset.bound = "1";
  grid.addEventListener("click", (event) => {
    const add = event.target.closest("[data-add-offer]");
    if (add) {
      addToCart({ id: add.dataset.addOffer, name: add.dataset.name, price: Number(add.dataset.price), kind: "offer" });
      return;
    }
    if (event.target.closest("[data-goto-booking]")) {
      event.preventDefault();
      document.getElementById("booking")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
}
