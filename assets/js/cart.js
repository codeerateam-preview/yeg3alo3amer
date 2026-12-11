/* ==========================================================================
   Cart — add dishes and offers, change quantities, see the total, and send the
   order to the restaurant on WhatsApp in one organised message.
   Opening WhatsApp is not a confirmation: the message says so, the panel says
   so, and nothing here claims the restaurant accepted anything.
   ========================================================================== */

import { t, getLang } from "./i18n.js?v=r12110720";
import { contact, settings, canOrder } from "./store.js?v=r12110720";
import { API_BASE } from "./config.js?v=r12110720";

const STORAGE_KEY = "y3a-cart";
const state = { items: [], open: false };

const money = (n) => `${Math.round(n * 100) / 100}`;
const total = () => Math.round(state.items.reduce((sum, i) => sum + i.price * i.qty, 0) * 100) / 100;

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    state.items = Array.isArray(raw) ? raw.filter((i) => i && i.id && Number(i.price) >= 0 && Number(i.qty) > 0) : [];
  } catch {
    state.items = [];
  }
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.items));
  } catch {
    /* private mode: the cart simply does not survive the visit */
  }
}

/* ---------- cart actions ---------- */

export function addToCart({ id, name, price, kind = "item" }) {
  if (!canOrder()) return;
  const found = state.items.find((i) => i.id === id && i.kind === kind);
  if (found) found.qty = Math.min(99, found.qty + 1);
  else state.items.push({ id, name, price: Number(price), kind, qty: 1 });
  save();
  paint();
  openCart();
}

export function setQty(id, kind, qty) {
  const item = state.items.find((i) => i.id === id && i.kind === kind);
  if (!item) return;
  const next = Math.max(0, Math.min(99, Number(qty) || 0));
  if (next === 0) state.items = state.items.filter((i) => !(i.id === id && i.kind === kind));
  else item.qty = next;
  save();
  paint();
}

export function removeFromCart(id, kind) {
  state.items = state.items.filter((i) => !(i.id === id && i.kind === kind));
  save();
  paint();
}

export function clearCart() {
  state.items = [];
  save();
  paint();
}

export const cartCount = () => state.items.reduce((n, i) => n + i.qty, 0);

/* ---------- message ---------- */

export function orderMessage() {
  const lang = getLang();
  const s = settings().ordering || {};
  const greeting = lang === "ar" ? (s.orderMessageAr || "مرحبًا، أريد أن أطلب:") : (s.orderMessageEn || "Hello, I would like to order:");
  const lines = state.items.map((i) => `• ${i.name} × ${i.qty} = ${money(i.price * i.qty)}`);
  const totalLabel = lang === "ar" ? "الإجمالي" : "Total";
  const currency = lang === "ar" ? "ج.م" : "EGP";
  const ask = lang === "ar"
    ? "برجاء تأكيد الطلب وميعاد الاستلام."
    : "Please confirm the order and the pickup time.";
  return [greeting, "", ...lines, "", `${totalLabel}: ${money(total())} ${currency}`, "", ask].join("\n");
}

export function whatsappHref() {
  const number = String(contact().whatsapp || "").replace(/\D/g, "");
  return `https://wa.me/${number}?text=${encodeURIComponent(orderMessage())}`;
}

/* ---------- rendering ---------- */

function paint() {
  const badge = document.getElementById("cartCount");
  const count = cartCount();
  if (badge) {
    badge.textContent = count ? String(count) : "";
    badge.hidden = count === 0;
  }
  const list = document.getElementById("cartItems");
  const foot = document.getElementById("cartFoot");
  if (!list) return;

  if (!state.items.length) {
    list.innerHTML = `<p class="cart__empty">${t("cart.empty")}</p>`;
    if (foot) foot.innerHTML = "";
    return;
  }

  list.innerHTML = state.items.map((i) => `
    <li class="cart__row" data-id="${i.id}" data-kind="${i.kind}">
      <div class="cart__name">${escapeHtml(i.name)}<span class="cart__unit">${money(i.price)} ${t("offer.currency")}</span></div>
      <div class="cart__qty">
        <button type="button" class="cart__step" data-step="-1" aria-label="${t("cart.less")}">−</button>
        <input type="number" min="0" max="99" value="${i.qty}" inputmode="numeric" aria-label="${t("cart.qty")}">
        <button type="button" class="cart__step" data-step="1" aria-label="${t("cart.more")}">+</button>
      </div>
      <div class="cart__line">${money(i.price * i.qty)}</div>
      <button type="button" class="cart__remove" aria-label="${t("cart.remove")}">✕</button>
    </li>`).join("");

  if (foot) {
    foot.innerHTML = `
      <p class="cart__total"><span>${t("cart.total")}</span><strong>${money(total())} ${t("offer.currency")}</strong></p>
      <p class="cart__note">${t("cart.notConfirmed")}</p>
      <a class="btn btn--primary cart__send" id="cartSend" href="${whatsappHref()}" target="_blank" rel="noopener">
        ${t("cart.send")}
      </a>
      <button type="button" class="btn btn--ghost cart__clear" id="cartClear">${t("cart.clear")}</button>`;
  }
}

function escapeHtml(value) {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function openCart() {
  state.open = true;
  const drawer = document.getElementById("cartDrawer");
  if (!drawer) return;
  drawer.hidden = false;
  drawer.classList.add("is-open");
  document.body.classList.add("is-locked");
  paint();
  drawer.querySelector(".cart__close")?.focus();
}

export function closeCart() {
  state.open = false;
  const drawer = document.getElementById("cartDrawer");
  if (!drawer) return;
  drawer.classList.remove("is-open");
  drawer.hidden = true;
  document.body.classList.remove("is-locked");
}

/* Record the order server-side when a backend is configured, then let the
   browser open WhatsApp. The order is recorded as "new", never as confirmed. */
async function recordOrder() {
  if (!state.items.length) return;
  try {
    await fetch(`${API_BASE}/api/public/orders`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "order", items: state.items.map((i) => ({ ...i })) }),
    });
  } catch {
    /* the WhatsApp message is the order of record when no backend answers */
  }
}

/* Language switch: repaint the drawer in the new language if it exists. */
export function refreshCart() {
  const drawer = document.getElementById("cartDrawer");
  if (!drawer) return;
  drawer.querySelector("#cartTitle").textContent = t("cart.title");
  drawer.querySelector(".cart__close").setAttribute("aria-label", t("cart.close"));
  paint();
}

export function initCart() {
  load();

  const drawer = document.createElement("div");
  drawer.className = "cart";
  drawer.id = "cartDrawer";
  drawer.hidden = true;
  drawer.innerHTML = `
    <div class="cart__scrim" data-cart-close></div>
    <section class="cart__panel" role="dialog" aria-modal="true" aria-labelledby="cartTitle">
      <header class="cart__head">
        <h2 id="cartTitle">${t("cart.title")}</h2>
        <button type="button" class="icon-btn cart__close" data-cart-close aria-label="${t("cart.close")}">✕</button>
      </header>
      <ul class="cart__list" id="cartItems"></ul>
      <footer class="cart__foot" id="cartFoot"></footer>
    </section>`;
  document.body.append(drawer);

  drawer.addEventListener("click", (event) => {
    if (event.target.closest("[data-cart-close]")) return closeCart();
    const row = event.target.closest(".cart__row");
    if (row) {
      const { id, kind } = row.dataset;
      const step = event.target.closest("[data-step]");
      if (step) {
        const item = state.items.find((i) => i.id === id && i.kind === kind);
        setQty(id, kind, (item?.qty || 0) + Number(step.dataset.step));
        return;
      }
      if (event.target.closest(".cart__remove")) return removeFromCart(id, kind);
    }
    if (event.target.closest("#cartClear")) return clearCart();
    if (event.target.closest("#cartSend")) {
      recordOrder();
      setTimeout(closeCart, 400);
    }
  });

  drawer.addEventListener("change", (event) => {
    const input = event.target.closest(".cart__qty input");
    if (!input) return;
    const row = input.closest(".cart__row");
    setQty(row.dataset.id, row.dataset.kind, input.value);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && state.open) closeCart();
  });

  document.querySelectorAll("[data-cart-open]").forEach((btn) => btn.addEventListener("click", openCart));
  paint();
}
