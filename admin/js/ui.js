/* ==========================================================================
   ui.js — the small DOM toolkit every screen is built from.
   No framework, no build step: nodes are created, never concatenated into
   HTML strings, so text that comes out of the database can never become markup.
   ========================================================================== */

/** Create an element. `props`: class, dataset, attrs, on* handlers, `ref`. */
export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "dataset") Object.assign(node.dataset, value);
    else if (key === "style" && typeof value === "object") Object.assign(node.style, value);
    else if (key === "ref") node.ref = value;
    else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === "value") node.value = value;
    else if (key === "checked") node.checked = Boolean(value);
    else if (key === "disabled") node.disabled = Boolean(value);
    else if (key === "html") node.innerHTML = value;
    else node.setAttribute(key, value === true ? "" : value);
  }
  for (const child of children.flat(4)) {
    if (child === null || child === undefined || child === false || child === "") continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

const SVG_NS = "http://www.w3.org/2000/svg";

/** A sprite icon: `icon("menu")` → <svg class="ico"><use href="#i-menu"/></svg>. */
export function icon(name, extra = "") {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", `ico ${extra}`.trim());
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const use = document.createElementNS(SVG_NS, "use");
  use.setAttribute("href", `#i-${name}`);
  svg.append(use);
  return svg;
}

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
  return node;
}

export function mount(node, ...children) {
  clear(node);
  node.append(...children.flat(3).filter(Boolean));
  return node;
}

/* ---------- formatting ---------- */

export const money = (value) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return new Intl.NumberFormat("en-EG", { maximumFractionDigits: 2 }).format(Math.round(number * 100) / 100);
};

export function fmtDate(value, lang = "ar") {
  if (!value) return "—";
  const raw = String(value);
  const date = new Date(raw.length <= 10 ? `${raw}T12:00:00` : raw);
  if (Number.isNaN(date.getTime())) return raw;
  return new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "ar-EG-u-nu-latn", {
    day: "numeric", month: "short", year: "numeric",
  }).format(date);
}

export function fmtDateTime(value, lang = "ar") {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "ar-EG-u-nu-latn", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
  }).format(date);
}

export function timeAgo(value, lang = "ar") {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  const ar = lang !== "en";
  const plural = (n, one, few, many) => (n === 1 ? one : n === 2 ? few : many);
  if (seconds < 60) return ar ? "الآن" : "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return ar ? `منذ ${minutes} ${plural(minutes, "دقيقة", "دقيقتين", "دقايق")}` : `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return ar ? `منذ ${hours} ${plural(hours, "ساعة", "ساعتين", "ساعات")}` : `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return ar ? `منذ ${days} ${plural(days, "يوم", "يومين", "أيام")}` : `${days} d ago`;
  return fmtDate(value, lang);
}

export const debounce = (fn, wait = 220) => {
  let timer = 0;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
};

/* ---------- toasts ---------- */

export function toast(message, kind = "info", timeout = 4200) {
  const host = document.getElementById("toasts");
  if (!host) return () => {};
  const node = h("div", { class: `toast toast--${kind}`, role: kind === "bad" ? "alert" : "status" },
    icon(kind === "ok" ? "check" : kind === "bad" ? "alert" : "info"),
    h("span", {}, message),
    h("button", {
      class: "toast__close", type: "button", "aria-label": "close",
      onclick: () => node.remove(),
    }, "✕"),
  );
  host.append(node);
  const timer = setTimeout(() => node.remove(), timeout);
  node.addEventListener("mouseenter", () => clearTimeout(timer), { once: true });
  return () => { clearTimeout(timer); node.remove(); };
}

/* ---------- layers: modal + confirm ---------- */

let layerSeq = 0;

/**
 * Open a modal layer. Returns { close, panel }.
 * Focus is trapped inside, Escape closes, and the page behind stops scrolling.
 */
export function openLayer(content, { onClose, label = "dialog" } = {}) {
  const root = document.getElementById("layers");
  const id = `layer-${++layerSeq}`;
  const previouslyFocused = document.activeElement;
  const scrim = h("div", { class: "layer__scrim", onclick: () => close() });
  const layer = h("div", { class: "layer", role: "presentation", "data-layer": id }, scrim, content);
  root.append(layer);
  const body = document.body;
  const hadOverflow = body.style.overflow;
  body.style.overflow = "hidden";

  const focusables = () => [...layer.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
    .filter((el) => el.offsetParent !== null || el === document.activeElement);

  const onKey = (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      close();
      return;
    }
    if (event.key !== "Tab") return;
    const items = focusables();
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  };
  document.addEventListener("keydown", onKey, true);

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    document.removeEventListener("keydown", onKey, true);
    layer.remove();
    body.style.overflow = hadOverflow;
    if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus({ preventScroll: true });
    onClose?.();
  }

  requestAnimationFrame(() => {
    const target = content.querySelector("[autofocus], input, select, textarea, button");
    if (target) target.focus({ preventScroll: true });
  });

  layer.setAttribute("aria-label", label);
  return { close, panel: content, layer };
}

/** A styled confirmation dialog. Resolves true only when the action is confirmed. */
export function confirmAction({ title, message, name = "", confirmLabel = "تأكيد", cancelLabel = "إلغاء", danger = true }) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const panel = h("div", { class: "modal modal--sm", role: "dialog", "aria-modal": "true", "aria-labelledby": "confirmTitle" },
      h("div", { class: "modal__head" },
        h("div", { class: "confirm__icon" }, icon(danger ? "alert" : "info")),
        h("div", {},
          h("h2", { id: "confirmTitle" }, title),
          h("p", {}, message || "")),
        h("button", { class: "icon-btn", type: "button", "aria-label": "close", onclick: () => { finish(false); layer.close(); } }, icon("x")),
      ),
      name ? h("div", { class: "modal__body" }, h("p", { class: "confirm__name" }, name)) : null,
      h("div", { class: "modal__foot" },
        h("button", { class: "btn btn--ghost", type: "button", onclick: () => { finish(false); layer.close(); } }, cancelLabel),
        h("button", {
          class: `btn ${danger ? "btn--danger" : "btn--primary"}`, type: "button", autofocus: true,
          onclick: () => { finish(true); layer.close(); },
        }, confirmLabel),
      ),
    );
    const layer = openLayer(panel, { onClose: () => finish(false), label: title });
  });
}

/* ---------- form pieces ---------- */

let fieldSeq = 0;

/**
 * One labelled control with a hint and an inline error slot.
 * Returns { wrapper, input, setError, clearError, value }.
 */
export function field({ label, name, type = "text", value = "", placeholder = "", hint = "", required = false, options = null, rows = 0, ltr = false, wide = false, min, max, step, accept, disabled = false, onInput }) {
  const id = `f${++fieldSeq}`;
  let input;
  if (type === "textarea") {
    input = h("textarea", { id, name, rows: rows || 3, placeholder, dir: ltr ? "ltr" : null, disabled });
    input.value = value ?? "";
  } else if (type === "select") {
    input = h("select", { id, name, disabled },
      ...(options || []).map((option) => h("option", {
        value: option.value,
        selected: String(option.value) === String(value),
      }, option.label)));
    input.value = value ?? "";
  } else {
    input = h("input", { id, name, type, placeholder, dir: ltr ? "ltr" : null, min, max, step, accept, disabled });
    input.value = value ?? "";
    if (type === "checkbox") input.checked = Boolean(value);
  }
  const error = h("div", { class: "error", hidden: true });
  const wrapper = h("div", { class: `field${wide ? " wide" : ""}` },
    h("label", { class: "label", for: id }, label, required ? h("span", { class: "req", "aria-hidden": "true" }, "*") : null),
    input,
    hint ? h("div", { class: "hint" }, hint) : null,
    error,
  );
  const api = {
    wrapper, input, name,
    setError(message) {
      wrapper.classList.add("is-invalid");
      error.hidden = false;
      clear(error).append(icon("alert"), h("span", {}, message));
      input.setAttribute("aria-invalid", "true");
    },
    clearError() {
      wrapper.classList.remove("is-invalid");
      error.hidden = true;
      clear(error);
      input.removeAttribute("aria-invalid");
    },
    get value() { return input.type === "checkbox" ? input.checked : input.value; },
  };
  if (onInput) input.addEventListener("input", (event) => onInput(event.target.value, api));
  input.addEventListener("input", () => api.clearError());
  return api;
}

export function switchField({ label, name, checked = false, hint = "", onChange }) {
  const input = h("input", { type: "checkbox", name, checked });
  if (checked) input.checked = true;
  const wrapper = h("label", { class: "switch" },
    input,
    h("span", { class: "switch__track", "aria-hidden": "true" }),
    h("span", {}, label),
  );
  if (hint) wrapper.append(h("span", { class: "hint muted tiny", style: { display: "block" } }, hint));
  if (onChange) input.addEventListener("change", () => onChange(input.checked));
  return { wrapper, input, get value() { return input.checked; } };
}

/** Read every named control in a container into a plain object. */
export function readForm(root) {
  const data = {};
  root.querySelectorAll("input[name], select[name], textarea[name]").forEach((el) => {
    if (el.type === "checkbox") data[el.name] = el.checked;
    else if (el.type === "number") data[el.name] = el.value === "" ? null : Number(el.value);
    else data[el.name] = el.value;
  });
  return data;
}

/* ---------- states ---------- */

export function skeletonRows(count = 5) {
  return h("div", { class: "skeleton-stack", "aria-hidden": "true" },
    ...Array.from({ length: count }, () => h("div", { class: "skeleton skeleton--row" })));
}

export function emptyState({ title, text, actionLabel, onAction, iconName = "info" }) {
  return h("div", { class: "empty-state" },
    h("div", { class: "empty-state__icon" }, icon(iconName)),
    h("h3", {}, title),
    text ? h("p", {}, text) : null,
    actionLabel ? h("button", { class: "btn btn--primary", type: "button", onclick: onAction }, icon("plus"), actionLabel) : null,
  );
}

export function errorState({ title, text, onRetry, retryLabel = "إعادة المحاولة" }) {
  return h("div", { class: "empty-state error-state" },
    h("div", { class: "empty-state__icon" }, icon("alert")),
    h("h3", {}, title),
    text ? h("p", {}, text) : null,
    onRetry ? h("button", { class: "btn", type: "button", onclick: onRetry }, icon("refresh"), retryLabel) : null,
  );
}

/** Mark a button busy: disabled, spinner icon, label swapped back on finish. */
export function busy(button, on, busyLabel) {
  if (!button) return;
  if (on) {
    button.dataset.label = button.dataset.label || button.textContent;
    button.setAttribute("aria-busy", "true");
    button.disabled = true;
    if (busyLabel) {
      clear(button).append(icon("refresh"), h("span", {}, busyLabel));
    }
  } else {
    button.removeAttribute("aria-busy");
    button.disabled = false;
    if (busyLabel && button.dataset.label) {
      clear(button).append(document.createTextNode(button.dataset.label));
    }
  }
}
