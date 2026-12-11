import { api as clientApi, downloadBackup } from "../api-client.js";

/* ==========================================================================
   Admin dashboard — talks to the backend over /api, never to localStorage as
   a database. Every save is a request; every screen reads what the server has.
   ========================================================================== */

const API = ""; // same origin as the dashboard
const app = document.getElementById("app");
const modal = document.getElementById("modal");
const modalTitle = document.getElementById("modalTitle");
const modalBody = document.getElementById("modalBody");
const modalFoot = document.getElementById("modalFoot");
const toasts = document.getElementById("toasts");

const state = {
  lang: document.documentElement.lang === "en" ? "en" : "ar",
  user: null,
  view: "overview",
  data: {},
  settings: null,
};

/* ---------- strings ---------- */

const S = {
  ar: {
    brand: "يجعلو عامر", panel: "لوحة التحكم", signIn: "تسجيل الدخول", email: "البريد الإلكتروني",
    password: "كلمة المرور", signOut: "تسجيل الخروج", wrongLogin: "البريد أو كلمة المرور غير صحيحة",
    overview: "نظرة عامة", menu: "المنيو", offers: "العروض", reviews: "التقييمات", gallery: "المعرض",
    orders: "الطلبات", reservations: "الحجوزات", settings: "الإعدادات", add: "إضافة", edit: "تعديل",
    del: "حذف", save: "حفظ", cancel: "إلغاء", confirmDelete: "تأكيد الحذف؟", saved: "تم الحفظ",
    failed: "حصل خطأ، جرّب تاني", empty: "لا توجد بيانات بعد", loading: "بنحمّل…",
    cMenu: "عدد أصناف المنيو", cOffers: "عدد العروض", cReviews: "عدد التقييمات", cPublished: "تقييمات منشورة",
    cRating: "متوسط التقييم", cOrders: "الطلبات المسجلة", cOrdersNew: "طلبات جديدة", cRes: "الحجوزات",
    cResPending: "حجوزات منتظرة", cGallery: "صور المعرض", recentOrders: "آخر الطلبات",
    recentRes: "آخر الحجوزات", activity: "آخر التغييرات", mode: "وضع التشغيل", modeOrder: "طلب فقط",
    modeReserve: "حجز فقط", modeBoth: "طلب وحجز", status: "الحالة", date: "التاريخ", total: "الإجمالي",
    name: "الاسم", phone: "الهاتف", people: "عدد الأفراد", time: "الوقت", note: "ملاحظات", items: "الأصناف",
    category: "القسم", price: "السعر", available: "متاح", hidden: "مخفي", arName: "الاسم بالعربية",
    enName: "الاسم بالإنجليزية", arDesc: "الوصف بالعربية", enDesc: "الوصف بالإنجليزية", image: "الصورة",
    upload: "رفع صورة", featured: "الأكثر طلبًا", active: "مفعّل", starts: "يبدأ", ends: "ينتهي",
    stars: "النجوم", published: "منشور", visible: "ظاهر", captionAr: "التعليق بالعربية",
    captionEn: "التعليق بالإنجليزية", altAr: "النص البديل بالعربية", altEn: "النص البديل بالإنجليزية",
    site: "بيانات المطعم", contact: "التواصل", hours: "المواعيد", ordering: "الطلب والحجز", seo: "SEO",
    appearance: "المظهر", backup: "نسخة احتياطية", changePassword: "تغيير كلمة المرور",
    currentPassword: "كلمة المرور الحالية", newPassword: "كلمة المرور الجديدة", changed: "تم التغيير",
    orderStatus: "حالة الطلب", resStatus: "حالة الحجز", new: "جديد", confirmed: "مؤكد", preparing: "بيتجهز",
    done: "تم", cancelled: "ملغي", pending: "منتظر", seated: "قاعد", refresh: "تحديث",
    taglineAr: "الشعار النصي بالعربية", taglineEn: "الشعار النصي بالإنجليزية", addressAr: "العنوان بالعربية",
    addressEn: "العنوان بالإنجليزية", copyrightAr: "حقوق النشر بالعربية", copyrightEn: "حقوق النشر بالإنجليزية",
    whatsapp: "رقم واتساب", phoneDisplay: "الهاتف المعروض", mapsQuery: "نص البحث في الخرائط",
    instagram: "إنستجرام", facebook: "فيسبوك", tiktok: "تيك توك", defaultTheme: "الوضع الافتراضي",
    light: "نهاري", dark: "ليلي", titleAr: "عنوان الصفحة بالعربية", titleEn: "عنوان الصفحة بالإنجليزية",
    descArSeo: "وصف الصفحة بالعربية", descEnSeo: "وصف الصفحة بالإنجليزية", orderMsgAr: "رسالة الطلب بالعربية",
    orderMsgEn: "رسالة الطلب بالإنجليزية", resMsgAr: "رسالة الحجز بالعربية", resMsgEn: "رسالة الحجز بالإنجليزية",
    recordOrders: "تسجيل الطلبات في قاعدة البيانات", categories: "أقسام المنيو", sort: "الترتيب",
    emailLabel: "البريد", descriptionAr: "الوصف بالعربية", descriptionEn: "الوصف بالإنجليزية",
  },
  en: {
    brand: "Yeg3alo 3amer", panel: "Dashboard", signIn: "Sign in", email: "Email", password: "Password",
    signOut: "Sign out", wrongLogin: "Wrong email or password", overview: "Overview", menu: "Menu",
    offers: "Offers", reviews: "Reviews", gallery: "Gallery", orders: "Orders", reservations: "Reservations",
    settings: "Settings", add: "Add", edit: "Edit", del: "Delete", save: "Save", cancel: "Cancel",
    hours: "Opening hours", hoursOpen: "Opens", hoursClose: "Closes", weekdays: "Saturday – Thursday", friday: "Friday",
    confirmDelete: "Delete this record?", saved: "Saved", failed: "Something went wrong, try again",
    empty: "Nothing here yet", loading: "Loading…", cMenu: "Menu items", cOffers: "Active offers",
    cReviews: "Reviews", cPublished: "Published reviews", cRating: "Average rating", cOrders: "Recorded orders",
    cOrdersNew: "New orders", cRes: "Reservations", cResPending: "Pending reservations", cGallery: "Gallery images",
    recentOrders: "Recent orders", recentRes: "Recent reservations", activity: "Recent changes",
    mode: "Operating mode", modeOrder: "Ordering only", modeReserve: "Reservations only", modeBoth: "Ordering and reservations",
    status: "Status", date: "Date", total: "Total", name: "Name", phone: "Phone", people: "Party size",
    time: "Time", note: "Notes", items: "Items", category: "Category", price: "Price", available: "Available",
    hidden: "Hidden", arName: "Arabic name", enName: "English name", arDesc: "Arabic description",
    enDesc: "English description", image: "Image", upload: "Upload image", featured: "Most ordered",
    active: "Active", starts: "Starts", ends: "Ends", stars: "Stars", published: "Published", visible: "Visible",
    captionAr: "Arabic caption", captionEn: "English caption", altAr: "Arabic alt text", altEn: "English alt text",
    site: "Restaurant details", contact: "Contact", hours: "Opening hours", ordering: "Ordering and booking",
    seo: "SEO", appearance: "Appearance", backup: "Backup", changePassword: "Change password",
    currentPassword: "Current password", newPassword: "New password", changed: "Password changed",
    orderStatus: "Order status", resStatus: "Reservation status", new: "New", confirmed: "Confirmed",
    preparing: "Preparing", done: "Done", cancelled: "Cancelled", pending: "Pending", seated: "Seated",
    refresh: "Refresh", taglineAr: "Arabic tagline", taglineEn: "English tagline", addressAr: "Arabic address",
    addressEn: "English address", copyrightAr: "Arabic copyright", copyrightEn: "English copyright",
    whatsapp: "WhatsApp number", phoneDisplay: "Displayed phone", mapsQuery: "Maps search text",
    instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", defaultTheme: "Default theme",
    light: "Light", dark: "Dark", titleAr: "Page title (Arabic)", titleEn: "Page title (English)",
    descArSeo: "Meta description (Arabic)", descEnSeo: "Meta description (English)",
    orderMsgAr: "Order message (Arabic)", orderMsgEn: "Order message (English)",
    resMsgAr: "Booking message (Arabic)", resMsgEn: "Booking message (English)",
    recordOrders: "Record orders in the database", categories: "Menu categories", sort: "Order",
    emailLabel: "Email", descriptionAr: "Arabic description", descriptionEn: "English description",
  },
};
const t = (key) => (S[state.lang][key] ?? S.ar[key] ?? key);

/* ---------- helpers ---------- */

function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "html") node.innerHTML = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "dataset") Object.assign(node.dataset, v);
    else node.setAttribute(k, v === true ? "" : v);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return node;
}

const fmtMoney = (n) => `${Math.round(Number(n) * 100) / 100}`;
const fmtDate = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso.length <= 10 ? `${iso}T12:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(state.lang === "en" ? "en-GB" : "ar-EG-u-nu-latn", { day: "numeric", month: "short", year: "numeric" }).format(d);
};

function toast(message, kind = "") {
  const node = h("div", { class: `toast${kind ? ` toast--${kind}` : ""}` }, message);
  toasts.append(node);
  setTimeout(() => node.remove(), 4200);
}

/* All requests go through api-client.js, which holds the backend URL and the
   admin's session token. The dashboard only maps a lost session back to the
   login screen. */
async function api(path, { method = "GET", body } = {}) {
  try {
    return await clientApi(path, { method, body });
  } catch (error) {
    if (error?.status === 401 && state.user) {
      state.user = null;
      renderLogin();
      throw new Error("signed out");
    }
    throw error;
  }
}

function setLang(lang) {
  state.lang = lang;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "en" ? "ltr" : "rtl";
  try { localStorage.setItem("y3a-admin-lang", lang); } catch {}
  render();
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem("y3a-admin-theme", theme); } catch {}
  render();
}

/* ---------- login ---------- */

function renderLogin(error = "") {
  app.innerHTML = "";
  const email = h("input", { type: "email", name: "email", autocomplete: "username", required: true, dir: "ltr" });
  const password = h("input", { type: "password", name: "password", autocomplete: "current-password", required: true, dir: "ltr" });
  const submit = h("button", { class: "btn btn--primary", type: "submit" }, t("signIn"));
  const form = h("form", {
    class: "login__form",
    onsubmit: async (event) => {
      event.preventDefault();
      submit.disabled = true;
      submit.textContent = t("loading");
      try {
        const out = await api("/api/auth/login", { method: "POST", body: { email: email.value, password: password.value } });
        state.user = out.user;
        await boot();
      } catch (err) {
        renderLogin(err.message === "HTTP 429" ? "Too many attempts. Wait a few minutes." : t("wrongLogin"));
      }
    },
  },
    h("label", { class: "field" }, h("span", {}, t("email")), email),
    h("label", { class: "field" }, h("span", {}, t("password")), password),
    submit,
  );
  app.append(h("div", { class: "login" },
    h("div", { class: "login__card" },
      h("div", { class: "login__brand" },
        h("span", { class: "login__mark" }, "ي ع"),
        h("div", {}, h("div", { class: "login__title" }, t("panel")), h("div", { class: "login__sub" }, t("brand")))),
      error ? h("p", { class: "login__hint", style: "color:var(--bad)" }, error) : null,
      form,
      h("p", { class: "login__hint" }, state.lang === "ar" ? "هذه الصفحة إدارية ومحمية. مفيش أي رابط ليها في الموقع العام." : "This page is admin-only and protected. Nothing on the public site links to it."),
    )));
  setTimeout(() => email.focus(), 30);
}

/* ---------- modal ---------- */

function closeModal() {
  modal.hidden = true;
  modalBody.innerHTML = "";
  modalFoot.innerHTML = "";
}

function openForm({ title, fields, values = {}, submitLabel, onSubmit }) {
  modalTitle.textContent = title;
  modalBody.innerHTML = "";
  modalFoot.innerHTML = "";
  const form = h("form", { class: "form-grid", id: "modalForm" });
  for (const field of fields) {
    const value = values[field.name] ?? field.default ?? "";
    let input;
    if (field.type === "textarea") input = h("textarea", { name: field.name }, value);
    else if (field.type === "select") input = h("select", { name: field.name }, ...field.options.map((o) => h("option", { value: o.value, selected: String(value) === String(o.value) }, o.label)));
    else if (field.type === "checkbox") {
      input = h("input", { type: "checkbox", name: field.name, checked: Boolean(value) });
      input.checked = Boolean(Number(value)) || value === true;
    } else if (field.type === "image") {
      input = h("input", { type: "text", name: field.name, value, dir: "ltr", placeholder: "assets/img/…" });
    } else input = h("input", { type: field.type || "text", name: field.name, value, dir: field.ltr ? "ltr" : null });
    const wrapper = field.type === "checkbox"
      ? h("label", { class: "field", style: "flex-direction:row;align-items:center;gap:8px" }, input, h("span", {}, field.label))
      : h("label", { class: `field${field.wide ? " wide" : ""}` }, h("span", {}, field.label), input);
    form.append(wrapper);
  }
  const submit = h("button", { class: "btn btn--primary", type: "submit" }, submitLabel || t("save"));
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = {};
    for (const field of fields) {
      const el = form.elements[field.name];
      if (!el) continue;
      if (field.type === "checkbox") data[field.name] = el.checked;
      else if (field.type === "number") data[field.name] = el.value === "" ? null : Number(el.value);
      else data[field.name] = el.value;
    }
    submit.disabled = true;
    try {
      await onSubmit(data);
      closeModal();
    } catch (error) {
      toast(error.message || t("failed"), "bad");
      submit.disabled = false;
    }
  });
  modalBody.append(form);
  modalFoot.append(h("button", { class: "btn btn--ghost", type: "button", onclick: closeModal }, t("cancel")), submit);
  modal.hidden = false;
  setTimeout(() => modalBody.querySelector("input, textarea, select")?.focus(), 40);
}

modal.addEventListener("click", (event) => {
  if (event.target.closest("[data-modal-close]")) closeModal();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !modal.hidden) closeModal();
});

/* ---------- shared pieces ---------- */

const STATUS_STYLES = { new: "warn", pending: "warn", confirmed: "ok", preparing: "ok", done: "ok", seated: "ok", cancelled: "bad" };
const badge = (status) => h("span", { class: `badge badge--${STATUS_STYLES[status] || ""}` }, t(status) || status);

function modeSwitch(settings, onChange) {
  const modes = [["order", t("modeOrder")], ["reserve", t("modeReserve")], ["both", t("modeBoth")]];
  return h("div", { class: "mode-switch", role: "group", "aria-label": t("mode") },
    ...modes.map(([value, label]) => h("button", {
      type: "button",
      "aria-pressed": String(settings.ordering.mode === value),
      onclick: () => onChange(value),
    }, label)));
}

async function saveSettings(patch, message = t("saved")) {
  const out = await api("/api/admin/settings", { method: "PUT", body: patch });
  state.settings = out.settings;
  toast(message, "ok");
  render();
}

function settingsField(labelKey, value, onChange, type = "text", ltr = false) {
  return h("label", { class: "field" }, h("span", {}, t(labelKey)),
    h("input", { type, value: value ?? "", dir: ltr ? "ltr" : null, onchange: (e) => onChange(e.target.value) }));
}

/* ---------- views ---------- */

async function viewOverview() {
  const data = await api("/api/admin/overview");
  state.settings = data.settings;
  const c = data.counts;
  const stat = (label, value, hint) => h("div", { class: "stat" },
    h("div", { class: "stat__label" }, label),
    h("div", { class: "stat__value" }, value),
    hint ? h("div", { class: "stat__hint" }, hint) : null);

  return h("div", { class: "view" },
    h("div", { class: "spread" },
      h("div", {}, h("h2", {}, t("overview")), h("p", { class: "muted small" }, state.lang === "ar" ? "كل الأرقام دي محسوبة من قاعدة البيانات دلوقتي." : "Every number here is counted from the database right now.")),
      modeSwitch(data.settings, (mode) => saveSettings({ ordering: { ...data.settings.ordering, mode } }))),
    h("div", { class: "grid-stats" },
      stat(t("cMenu"), c.menu), stat(t("cOffers"), c.offers), stat(t("cReviews"), c.reviews, `${c.reviewsPublished} ${t("cPublished")}`),
      stat(t("cRating"), c.ratingAverage ?? "—"), stat(t("cOrders"), c.orders, `${c.ordersNew} ${t("cOrdersNew")}`),
      stat(t("cRes"), c.reservations, `${c.reservationsPending} ${t("cResPending")}`), stat(t("cGallery"), c.gallery)),
    h("div", { class: "card" },
      h("h3", { class: "card__title" }, t("recentOrders")),
      data.recentOrders.length
        ? h("div", { class: "table-wrap" }, h("table", {},
            h("thead", {}, h("tr", {}, h("th", {}, t("date")), h("th", {}, t("items")), h("th", {}, t("total")), h("th", {}, t("status")))),
            h("tbody", {}, ...data.recentOrders.map((o) => h("tr", {},
              h("td", {}, fmtDate(o.created_at)),
              h("td", {}, `${(JSON.parse(o.items || "[]") || []).length} ×`),
              h("td", {}, fmtMoney(o.total)),
              h("td", {}, badge(o.status)))))))
        : h("p", { class: "empty" }, t("empty"))),
    h("div", { class: "card" },
      h("h3", { class: "card__title" }, t("recentRes")),
      data.recentReservations.length
        ? h("div", { class: "table-wrap" }, h("table", {},
            h("thead", {}, h("tr", {}, h("th", {}, t("name")), h("th", {}, t("people")), h("th", {}, t("date")), h("th", {}, t("time")), h("th", {}, t("status")))),
            h("tbody", {}, ...data.recentReservations.map((r) => h("tr", {},
              h("td", {}, r.name), h("td", {}, r.people), h("td", {}, fmtDate(r.date)), h("td", {}, r.time), h("td", {}, badge(r.status)))))))
        : h("p", { class: "empty" }, t("empty"))),
    h("div", { class: "card" },
      h("h3", { class: "card__title" }, t("activity")),
      h("ul", { class: "small muted", style: "margin:0;padding-inline-start:18px" },
        ...data.recentAudit.map((a) => h("li", {}, `${a.ts.slice(0, 16).replace("T", " ")} — ${a.actor}: ${a.action} ${a.detail || ""}`)))),
  );
}

const COLLECTIONS = {
  menu: {
    path: "/api/admin/menu",
    columns: [
      ["ar", "arName"], ["en", "enName"], ["category", "category"], ["price", "price"], ["available", "available"],
    ],
    fields: () => [
      { name: "ar", label: t("arName") }, { name: "en", label: t("enName") },
      { name: "category_id", label: t("category"), type: "select", options: (state.data.categories || []).map((c) => ({ value: c.id, label: state.lang === "ar" ? c.ar : c.en })) },
      { name: "price", label: t("price"), type: "number" },
      { name: "desc_ar", label: t("arDesc"), type: "textarea", wide: true },
      { name: "desc_en", label: t("enDesc"), type: "textarea", wide: true },
      { name: "image", label: t("image"), type: "image", wide: true },
      { name: "available", label: t("available"), type: "checkbox", default: 1 },
      { name: "hidden", label: t("hidden"), type: "checkbox" },
      { name: "sort", label: t("sort"), type: "number", default: 0 },
    ],
  },
  offers: {
    path: "/api/admin/offers",
    columns: [["ar", "arName"], ["en", "enName"], ["price", "price"], ["featured", "featured"], ["active", "active"]],
    fields: () => [
      { name: "ar", label: t("arName") }, { name: "en", label: t("enName") },
      { name: "price", label: t("price"), type: "number" },
      { name: "people_ar", label: `${t("people")} (ع)` }, { name: "people_en", label: `${t("people")} (EN)` },
      { name: "desc_ar", label: t("arDesc"), type: "textarea" }, { name: "desc_en", label: t("enDesc"), type: "textarea" },
      { name: "items_ar", label: `${t("items")} (ع، كل صنف في سطر)`, type: "textarea", wide: true },
      { name: "items_en", label: `${t("items")} (EN, one per line)`, type: "textarea", wide: true },
      { name: "image", label: t("image"), type: "image", wide: true },
      { name: "featured", label: t("featured"), type: "checkbox" },
      { name: "active", label: t("active"), type: "checkbox", default: 1 },
      { name: "sort", label: t("sort"), type: "number", default: 0 },
    ],
    prepare: (row) => ({
      ...row,
      items_ar: typeof row.items_ar === "string" ? row.items_ar.split("\n").map((s) => s.trim()).filter(Boolean) : row.items_ar,
      items_en: typeof row.items_en === "string" ? row.items_en.split("\n").map((s) => s.trim()).filter(Boolean) : row.items_en,
    }),
  },
  reviews: {
    path: "/api/admin/reviews",
    columns: [["name_ar", "name"], ["stars", "stars"], ["date", "date"], ["published", "published"]],
    fields: () => [
      { name: "name_ar", label: `${t("name")} (ع)` }, { name: "name_en", label: `${t("name")} (EN)` },
      { name: "stars", label: t("stars"), type: "number", default: 5 },
      { name: "date", label: t("date"), type: "date" },
      { name: "text_ar", label: t("arDesc"), type: "textarea", wide: true },
      { name: "text_en", label: t("enDesc"), type: "textarea", wide: true },
      { name: "published", label: t("published"), type: "checkbox" },
    ],
  },
  gallery: {
    path: "/api/admin/gallery",
    columns: [["image", "image"], ["caption_ar", "captionAr"], ["visible", "visible"]],
    fields: () => [
      { name: "image", label: t("image"), type: "image", wide: true },
      { name: "caption_ar", label: t("captionAr") }, { name: "caption_en", label: t("captionEn") },
      { name: "alt_ar", label: t("altAr") }, { name: "alt_en", label: t("altEn") },
      { name: "visible", label: t("visible"), type: "checkbox", default: 1 },
      { name: "sort", label: t("sort"), type: "number", default: 0 },
    ],
  },
};

async function viewCollection(kind) {
  const def = COLLECTIONS[kind];
  const [{ rows }, site] = await Promise.all([api(def.path), api("/api/public/site")]);
  state.data.categories = site.categories;

  const cell = (row, [key, label]) => {
    if (key === "available" || key === "visible") return row[key] ? h("span", { class: "badge badge--ok" }, "✓") : h("span", { class: "badge badge--bad" }, "—");
    if (key === "published") return row.published ? h("span", { class: "badge badge--ok" }, t("published")) : h("span", { class: "badge" }, "—");
    if (key === "active") return row.active ? h("span", { class: "badge badge--ok" }, t("active")) : h("span", { class: "badge badge--bad" }, "—");
    if (key === "featured") return row.featured ? h("span", { class: "badge" }, t("featured")) : "";
    if (key === "category") { const c = site.categories.find((x) => x.id === row.category_id); return c ? (state.lang === "ar" ? c.ar : c.en) : row.category_id; }
    if (key === "price") return fmtMoney(row.price);
    if (key === "date") return fmtDate(row.date);
    if (key === "image") return h("img", { class: "thumb", src: String(row.image || "").startsWith("http") ? row.image : `../${row.image}`, alt: "" });
    if (key === "stars") return "★".repeat(Number(row.stars));
    return row[key];
  };

  const openEditor = (row) => {
    const values = row || {};
    const fields = def.fields();
    if (kind === "offers") {
      fields.forEach((f) => {
        if (f.name === "items_ar") f.default = "";
        if (f.name === "items_en") f.default = "";
      });
      values.items_ar = (values.items_ar || []).join("\n");
      values.items_en = (values.items_en || []).join("\n");
    }
    openForm({
      title: row ? `${t("edit")} — ${row.ar || row.name_ar || row.caption_ar || ""}` : `${t("add")}`,
      fields,
      values,
      onSubmit: async (data) => {
        const payload = def.prepare ? def.prepare(data) : data;
        if (row) await api(`${def.path}/${row.id}`, { method: "PUT", body: payload });
        else await api(def.path, { method: "POST", body: payload });
        toast(t("saved"), "ok");
        render();
      },
    });
  };

  const remove = (row) => {
    if (!window.confirm(t("confirmDelete"))) return;
    api(`${def.path}/${row.id}`, { method: "DELETE" }).then(() => { toast(t("saved"), "ok"); render(); }).catch((e) => toast(e.message, "bad"));
  };

  return h("div", { class: "view" },
    h("div", { class: "spread" },
      h("h2", {}, t(kind)),
      h("div", { class: "row" },
        h("button", { class: "btn", type: "button", onclick: () => render() }, t("refresh")),
        h("button", { class: "btn btn--primary", type: "button", onclick: () => openEditor(null) }, `+ ${t("add")}`))),
    rows.length
      ? h("div", { class: "table-wrap" }, h("table", {},
          h("thead", {}, h("tr", {}, ...def.columns.map(([, label]) => h("th", {}, t(label))), h("th", {}, ""))),
          h("tbody", {}, ...rows.map((row) => h("tr", {},
            ...def.columns.map((col) => h("td", {}, cell(row, col))),
            h("td", {}, h("div", { class: "row" },
              h("button", { class: "btn btn--sm", type: "button", onclick: () => openEditor(row) }, t("edit")),
              h("button", { class: "btn btn--sm btn--danger", type: "button", onclick: () => remove(row) }, t("del")))))))))
      : h("p", { class: "empty" }, t("empty")));
}

/* ---------- orders and reservations ---------- */

async function viewOrders() {
  const { rows } = await api("/api/admin/orders");
  const statuses = ["new", "confirmed", "preparing", "done", "cancelled"];
  return h("div", { class: "view" },
    h("div", { class: "spread" }, h("h2", {}, t("orders")),
      h("button", { class: "btn", type: "button", onclick: () => render() }, t("refresh"))),
    rows.length ? h("div", { class: "table-wrap" }, h("table", {},
      h("thead", {}, h("tr", {}, h("th", {}, t("date")), h("th", {}, t("name")), h("th", {}, t("phone")), h("th", {}, t("items")), h("th", {}, t("total")), h("th", {}, t("orderStatus")), h("th", {}, ""))),
      h("tbody", {}, ...rows.map((o) => {
        const items = JSON.parse(o.items || "[]");
        return h("tr", {},
          h("td", {}, fmtDate(o.created_at)),
          h("td", {}, o.customer_name || "—"),
          h("td", { dir: "ltr" }, o.phone || "—"),
          h("td", {}, items.map((i) => `${i.qty}× ${i.name}`).join("، ")),
          h("td", {}, fmtMoney(o.total)),
          h("td", {}, h("select", { value: o.status, onchange: async (e) => { try { await api(`/api/admin/orders/${o.id}`, { method: "PATCH", body: { status: e.target.value } }); toast(t("saved"), "ok"); } catch (err) { toast(err.message, "bad"); } } }, ...statuses.map((s) => h("option", { value: s, selected: s === o.status }, t(s))))),
          h("td", {}, h("button", { class: "btn btn--sm btn--danger", type: "button", onclick: async () => { if (!window.confirm(t("confirmDelete"))) return; await api(`/api/admin/orders/${o.id}`, { method: "DELETE" }); render(); } }, t("del"))));
      })))) : h("p", { class: "empty" }, t("empty")));
}

async function viewReservations() {
  const { rows } = await api("/api/admin/reservations");
  const statuses = ["pending", "confirmed", "seated", "cancelled"];
  return h("div", { class: "view" },
    h("div", { class: "spread" }, h("h2", {}, t("reservations")),
      h("button", { class: "btn", type: "button", onclick: () => render() }, t("refresh"))),
    rows.length ? h("div", { class: "table-wrap" }, h("table", {},
      h("thead", {}, h("tr", {}, h("th", {}, t("date")), h("th", {}, t("name")), h("th", {}, t("phone")), h("th", {}, t("people")), h("th", {}, t("time")), h("th", {}, t("note")), h("th", {}, t("resStatus")), h("th", {}, ""))),
      h("tbody", {}, ...rows.map((r) => h("tr", {},
        h("td", {}, fmtDate(r.created_at)),
        h("td", {}, r.name),
        h("td", { dir: "ltr" }, r.phone),
        h("td", {}, r.people),
        h("td", {}, `${fmtDate(r.date)} · ${r.time}`),
        h("td", {}, r.note || "—"),
        h("td", {}, h("select", { value: r.status, onchange: async (e) => { try { await api(`/api/admin/reservations/${r.id}`, { method: "PATCH", body: { status: e.target.value } }); toast(t("saved"), "ok"); } catch (err) { toast(err.message, "bad"); } } }, ...statuses.map((s) => h("option", { value: s, selected: s === r.status }, t(s))))),
        h("td", {}, h("button", { class: "btn btn--sm btn--danger", type: "button", onclick: async () => { if (!window.confirm(t("confirmDelete"))) return; await api(`/api/admin/reservations/${r.id}`, { method: "DELETE" }); render(); } }, t("del"))))))))
      : h("p", { class: "empty" }, t("empty")));
}

/* ---------- settings ---------- */

async function viewSettings() {
  const { settings } = await api("/api/admin/settings");
  state.settings = settings;
  const group = (title, fields) => h("section", { class: "card" }, h("h3", { class: "card__title" }, title), h("div", { class: "form-grid" }, ...fields));

  const textField = (obj, key, label, opts = {}) => h("label", { class: `field${opts.wide ? " wide" : ""}` }, h("span", {}, t(label)),
    opts.type === "textarea"
      ? h("textarea", {
          rows: 3, dir: opts.ltr ? "ltr" : null,
          oninput: (e) => { obj[key] = e.target.value; },
        }, obj[key] ?? "")
      : h("input", {
          type: opts.type || "text", value: obj[key] ?? "", dir: opts.ltr ? "ltr" : null,
          oninput: (e) => { obj[key] = opts.type === "number" ? Number(e.target.value) : e.target.value; },
        }));

  const withSave = (groupKey, section) => { section.append(saveBtn(groupKey)); return section; };

  const saveBtn = (groupKey) => h("div", { class: "row", style: "margin-top:14px" },
    h("button", { class: "btn btn--primary", type: "button", onclick: () => saveSettings({ [groupKey]: settings[groupKey] }) }, t("save")));

  const site = { ...settings.site }, contact = { ...settings.contact }, ordering = { ...settings.ordering }, seo = { ...settings.seo };
  const appearance = { ...settings.appearance };

  return h("div", { class: "view" },
    h("h2", {}, t("settings")),
    h("section", { class: "card" },
      h("h3", { class: "card__title" }, t("mode")),
      h("div", { class: "row" }, modeSwitch(settings, (mode) => saveSettings({ ordering: { ...settings.ordering, mode } }))),
      h("p", { class: "small muted" }, state.lang === "ar"
        ? "الوضع بيتطبق على الموقع كله: الأصناف والعروض والأزرار. اختيار «حجز فقط» بيحوّل كل أزرار الطلب لحجز."
        : "One switch drives the whole site: dishes, offers and buttons. “Reservations only” turns every order button into a booking action.")),
    withSave("site", group(t("site"), [
      textField(site, "nameAr", "arName"), textField(site, "nameEn", "enName"),
      textField(site, "taglineAr", "taglineAr"), textField(site, "taglineEn", "taglineEn"),
      textField(site, "descriptionAr", "descriptionAr", { wide: true, type: "textarea" }),
      textField(site, "descriptionEn", "descriptionEn", { wide: true, type: "textarea" }),
      textField(site, "addressAr", "addressAr"), textField(site, "addressEn", "addressEn"),
      textField(site, "copyrightAr", "copyrightAr"), textField(site, "copyrightEn", "copyrightEn"),
    ])),
    withSave("contact", group(t("contact"), [
      textField(contact, "whatsapp", "whatsapp", { ltr: true }), textField(contact, "phone", "phone", { ltr: true }),
      textField(contact, "phoneDisplay", "phoneDisplay", { ltr: true }), textField(contact, "email", "email", { ltr: true }),
      textField(contact, "mapsQuery", "mapsQuery"), textField(contact, "instagram", "instagram", { ltr: true }),
      textField(contact, "facebook", "facebook", { ltr: true }), textField(contact, "tiktok", "tiktok", { ltr: true }),
    ])),
    withSave("ordering", group(t("ordering"), [
      textField(ordering, "orderMessageAr", "orderMsgAr", { wide: true }), textField(ordering, "orderMessageEn", "orderMsgEn", { wide: true }),
      textField(ordering, "reservationMessageAr", "resMsgAr", { wide: true }), textField(ordering, "reservationMessageEn", "resMsgEn", { wide: true }),
      h("label", { class: "field", style: "flex-direction:row;align-items:center;gap:8px" },
        h("input", { type: "checkbox", checked: Boolean(ordering.recordOrders), onchange: (e) => { ordering.recordOrders = e.target.checked; } }),
        h("span", {}, t("recordOrders"))),
    ])),
    withSave("seo", group(t("seo"), [
      textField(seo, "titleAr", "titleAr", { wide: true }), textField(seo, "titleEn", "titleEn", { wide: true }),
      textField(seo, "descriptionAr", "descArSeo", { wide: true }), textField(seo, "descriptionEn", "descEnSeo", { wide: true }),
    ])),
    withSave("appearance", group(t("appearance"), [
      h("label", { class: "field" }, h("span", {}, t("defaultTheme")),
        h("select", { onchange: (e) => { appearance.defaultTheme = e.target.value; } },
          h("option", { value: "light", selected: appearance.defaultTheme === "light" }, t("light")),
          h("option", { value: "dark", selected: appearance.defaultTheme === "dark" }, t("dark")))),
    ])),
    h("section", { class: "card" },
      h("h3", { class: "card__title" }, t("backup")),
      h("p", { class: "small muted" }, state.lang === "ar" ? "نزّل نسخة JSON فيها كل الجداول." : "Download a JSON dump of every table."),
      h("div", { class: "row" }, h("button", {
        class: "btn", type: "button",
        onclick: async (event) => {
          const button = event.currentTarget;
          button.disabled = true;
          try { await downloadBackup(); toast(t("backup"), "ok"); }
          catch (error) { toast(error.message, "bad"); }
          finally { button.disabled = false; }
        },
      }, t("backup")))),
    h("section", { class: "card" },
      h("h3", { class: "card__title" }, t("changePassword")),
      (() => {
        const current = h("input", { type: "password", dir: "ltr", autocomplete: "current-password" });
        const next = h("input", { type: "password", dir: "ltr", autocomplete: "new-password" });
        return h("form", {
          class: "form-grid",
          onsubmit: async (event) => {
            event.preventDefault();
            try {
              await api("/api/admin/password", { method: "POST", body: { current: current.value, next: next.value } });
              toast(t("changed"), "ok");
              current.value = ""; next.value = "";
            } catch (error) { toast(error.message, "bad"); }
          },
        },
          h("label", { class: "field" }, h("span", {}, t("currentPassword")), current),
          h("label", { class: "field" }, h("span", {}, t("newPassword")), next),
          h("div", { class: "row", style: "align-self:end" }, h("button", { class: "btn btn--primary", type: "submit" }, t("save"))));
      })()),
  );
}

/* ---------- shell ---------- */

const NAV = [
  ["overview", "overview"], ["menu", "menu"], ["offers", "offers"], ["reviews", "reviews"],
  ["gallery", "gallery"], ["orders", "orders"], ["reservations", "reservations"], ["settings", "settings"],
];

async function renderView() {
  const host = document.getElementById("viewHost");
  if (!host) return;
  host.innerHTML = "";
  host.append(h("p", { class: "empty" }, t("loading")));
  try {
    let view;
    if (state.view === "overview") view = await viewOverview();
    else if (["menu", "offers", "reviews", "gallery"].includes(state.view)) view = await viewCollection(state.view);
    else if (state.view === "orders") view = await viewOrders();
    else if (state.view === "reservations") view = await viewReservations();
    else view = await viewSettings();
    host.innerHTML = "";
    host.append(view);
  } catch (error) {
    host.innerHTML = "";
    host.append(h("p", { class: "empty" }, `${t("failed")}: ${error.message}`));
  }
}

function render() {
  if (!state.user) {
    renderLogin();
    return;
  }
  const theme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  app.innerHTML = "";
  app.append(
    h("aside", { class: "side" },
      h("div", { class: "side__brand" },
        h("span", { class: "login__mark" }, "ي ع"),
        h("div", {}, h("div", {}, t("brand")), h("div", { class: "login__sub" }, t("panel")))),
      h("nav", { class: "side__nav" }, ...NAV.map(([key, label]) => h("button", {
        class: "nav-btn", type: "button", "aria-current": state.view === key ? "page" : null,
        onclick: () => { state.view = key; render(); },
      }, t(label)))),
      h("div", { class: "side__foot" },
        h("button", { class: "btn btn--ghost", type: "button", onclick: () => setLang(state.lang === "ar" ? "en" : "ar") },
          state.lang === "ar" ? "English" : "العربية"),
        h("button", { class: "btn btn--ghost", type: "button", onclick: () => setTheme(theme === "dark" ? "light" : "dark") },
          theme === "dark" ? t("light") : t("dark")),
        h("button", {
          class: "btn btn--ghost", type: "button",
          onclick: async () => { try { await api("/api/auth/logout", { method: "POST" }); } catch {} state.user = null; renderLogin(); },
        }, t("signOut")))),
    h("main", { class: "main" },
      h("header", { class: "topbar" },
        h("div", {}, h("div", { class: "topbar__title" }, t(state.view)), h("div", { class: "small muted" }, state.user.email)),
        h("div", { class: "topbar__actions" },
          h("a", { class: "btn btn--sm", href: "../index.html", target: "_blank", rel: "noopener" }, state.lang === "ar" ? "الموقع" : "Site"))),
      h("div", { id: "viewHost" })),
  );
  renderView();
}

async function boot() {
  try {
    const me = await api("/api/auth/me");
    state.user = me.user;
    render();
  } catch {
    state.user = null;
    renderLogin();
  }
}

boot();
