/* ==========================================================================
   views/overview.js — the first screen: what is happening in the restaurant
   right now. Every number is counted from the database at load time; nothing
   is invented, and a chart only appears when there are rows behind it.
   ========================================================================== */

import { h, icon, money, fmtDate, fmtDateTime, timeAgo, emptyState } from "../ui.js";
import { t, getLang } from "../i18n.js";
import * as api from "../api.js";
import { isOpenNow, readHours, rangeLabel } from "../hours.js";
import { statusBadge, modeSwitch, pageHead, kpi, recordList } from "./shared.js";

const DAY = 86_400_000;

export async function renderOverview({ navigate, refreshCounts }) {
  const data = await api.overview();
  const [orders, reservations] = await Promise.all([
    api.listOrders().catch(() => []),
    api.listReservations().catch(() => []),
  ]);
  const counts = data.counts || {};
  const settings = data.settings || {};
  const open = isOpenNow(settings);
  const hours = readHours(settings);
  const todayIndex = new Date().toLocaleDateString("en-US", { timeZone: "Africa/Cairo", weekday: "short" });
  const todayRow = todayIndex === "Fri" ? hours.friday : hours.weekdays;

  const mode = settings?.ordering?.mode || "both";
  const modeCard = h("div", { class: "card" },
    h("div", { class: "card__head" },
      h("div", {}, h("h3", { class: "card__title" }, icon("sliders"), t("mode")),
        h("p", { class: "card__sub" }, getLang() === "en" ? "One switch drives the whole site." : "مفتاح واحد بيحكم الموقع كله."))),
    h("div", { class: "card__body", style: { display: "grid", gap: "10px" } },
      modeSwitch(mode, async (next) => {
        await api.saveSettings({ ordering: { ...(settings.ordering || {}), mode: next } });
        navigate("overview");
      }),
      h("div", { class: "status-line" },
        h("span", { class: `status-pill ${open === false ? "status-pill--closed" : "status-pill--open"}` },
          h("span", { class: "dot" }), open === null ? "—" : t(open ? "openNow" : "closedNow")),
        h("span", { class: "small muted" }, `${t("hoursToday")}: ${todayRow.ar && getLang() === "ar" ? todayRow.ar : todayRow.en} · ${rangeLabel(todayRow, getLang())}`)),
    ),
  );

  const kpis = h("div", { class: "kpis" },
    kpi({ label: t("kMenu"), value: counts.menu ?? 0, icon: "book", route: "menu", navigate }),
    kpi({ label: t("kOffers"), value: counts.offers ?? 0, icon: "tag", route: "offers", navigate }),
    kpi({ label: t("kReviews"), value: counts.reviewsPublished ?? 0, icon: "star", route: "reviews", navigate,
      hint: counts.ratingAverage ? `${t("kRating")} ${counts.ratingAverage}` : null }),
    kpi({ label: t("kOrders"), value: counts.orders ?? 0, icon: "receipt", route: "orders", navigate }),
    kpi({ label: t("kRes"), value: counts.reservations ?? 0, icon: "calendar", route: "reservations", navigate }),
    kpi({ label: t("kNew"), value: counts.ordersNew ?? 0, icon: "bell", route: "orders", navigate, alert: Number(counts.ordersNew) > 0 }),
    kpi({ label: t("kPending"), value: counts.reservationsPending ?? 0, icon: "clock", route: "reservations", navigate, alert: Number(counts.reservationsPending) > 0 }),
  );

  const recentOrders = h("div", { class: "card" },
    h("div", { class: "card__head" },
      h("h3", { class: "card__title" }, icon("receipt"), t("recentOrders")),
      h("button", { class: "btn btn--ghost btn--sm", type: "button", onclick: () => navigate("orders") }, h("span", {}, t("viewAll")), icon("chevron-inline"))),
    data.recentOrders?.length
      ? recordList(data.recentOrders.slice(0, 6).map((order) => ({
          title: `${t("orderNo")} ${String(order.id).slice(-6).toUpperCase()}`,
          meta: [
            { icon: "clock", text: fmtDateTime(order.created_at, getLang()) },
            { icon: "receipt", text: `${(Array.isArray(order.items) ? order.items : JSON.parse(order.items || "[]")).length} ${t("items")}` },
          ],
          value: `${money(order.total)} EGP`,
          badge: statusBadge(order.status),
          onClick: () => navigate("orders"),
        })))
      : emptyState({ title: t("emptyTitle"), text: getLang() === "en" ? "Orders placed on the site appear here." : "الطلبات اللي بتوصل من الموقع هتظهر هنا.", iconName: "receipt" }),
  );

  const recentRes = h("div", { class: "card" },
    h("div", { class: "card__head" },
      h("h3", { class: "card__title" }, icon("calendar"), t("recentRes")),
      h("button", { class: "btn btn--ghost btn--sm", type: "button", onclick: () => navigate("reservations") }, h("span", {}, t("viewAll")), icon("chevron-inline"))),
    data.recentReservations?.length
      ? recordList(data.recentReservations.slice(0, 5).map((res) => ({
          title: res.name,
          meta: [
            { icon: "calendar", text: fmtDate(res.date, getLang()) },
            { icon: "clock", text: res.time },
            { icon: "user", text: `${res.people}` },
          ],
          badge: statusBadge(res.status),
          onClick: () => navigate("reservations"),
        })))
      : emptyState({ title: t("emptyTitle"), text: getLang() === "en" ? "Bookings from the site appear here." : "الحجوزات اللي بتيجي من الموقع هتظهر هنا.", iconName: "calendar" }),
  );

  const chartCard = chart(orders, reservations);

  const feed = h("div", { class: "card" },
    h("div", { class: "card__head" },
      h("h3", { class: "card__title" }, icon("history"), t("recentActivity")),
      h("button", { class: "btn btn--ghost btn--sm", type: "button", onclick: () => navigate("activity") }, h("span", {}, t("viewAll")), icon("chevron-inline"))),
    data.recentAudit?.length
      ? h("div", { class: "card__body" }, h("ul", { class: "feed" }, ...data.recentAudit.slice(0, 7).map((row) => h("li", {},
          h("span", { class: "feed__dot" }),
          h("div", { class: "feed__body" },
            h("span", { class: "feed__text" }, describeAudit(row)),
            h("span", { class: "feed__time" }, `${row.actor_email || row.actor || "—"} · ${timeAgo(row.ts, getLang())}`))))))
      : emptyState({ title: t("emptyTitle"), text: getLang() === "en" ? "Every change is written here." : "كل تعديل بيتسجل هنا.", iconName: "history" }),
  );

  refreshCounts?.();

  return h("div", { class: "stack" },
    pageHead({
      title: t("overview"),
      sub: getLang() === "en"
        ? "Everything below is counted from the restaurant's database as you open this page."
        : "كل رقم هنا محسوب من قاعدة بيانات المطعم لحظة فتح الصفحة.",
      actions: [
        h("button", { class: "btn btn--ghost", type: "button", onclick: () => navigate("menu") }, icon("plus"), h("span", {}, t("newDish"))),
        h("button", { class: "btn btn--primary", type: "button", onclick: () => navigate("orders") }, icon("receipt"), h("span", {}, t("allOrders"))),
      ],
    }),
    kpis,
    h("div", { class: "split" },
      h("div", { class: "stack" }, recentOrders, chartCard),
      h("div", { class: "stack" }, modeCard, recentRes, feed),
    ),
  );
}

const ACTIONS = {
  "menu_items.insert": ["أضاف صنف", "added a dish"],
  "menu_items.update": ["عدّل صنف", "updated a dish"],
  "menu_items.delete": ["حذف صنف", "deleted a dish"],
  "menu_categories.insert": ["أضاف قسم", "added a category"],
  "menu_categories.update": ["عدّل قسم", "updated a category"],
  "menu_categories.delete": ["حذف قسم", "deleted a category"],
  "offers.insert": ["أضاف عرض", "added an offer"],
  "offers.update": ["عدّل عرض", "updated an offer"],
  "offers.delete": ["حذف عرض", "deleted an offer"],
  "reviews.insert": ["أضاف تقييم", "added a review"],
  "reviews.update": ["عدّل تقييم", "updated a review"],
  "reviews.delete": ["حذف تقييم", "deleted a review"],
  "gallery.insert": ["أضاف صورة", "added a photo"],
  "gallery.update": ["عدّل صورة", "updated a photo"],
  "gallery.delete": ["حذف صورة", "deleted a photo"],
  "orders.insert": ["طلب جديد", "new order"],
  "orders.update": ["حدّث حالة طلب", "updated an order"],
  "orders.delete": ["حذف طلب", "deleted an order"],
  "reservations.insert": ["حجز جديد", "new booking"],
  "reservations.update": ["حدّث حالة حجز", "updated a booking"],
  "reservations.delete": ["حذف حجز", "deleted a booking"],
  "site_settings.update": ["حدّث إعدادات الموقع", "updated the site settings"],
};

export function describeAudit(row) {
  const pair = ACTIONS[row.action];
  const label = pair ? pair[getLang() === "en" ? 1 : 0] : row.action;
  const detail = String(row.detail || "");
  const short = detail.includes(" -> ") ? detail.split(" -> ").slice(-1)[0] : detail;
  return short ? `${label} — ${short}` : label;
}

function chart(orders, reservations) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const stamp = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const days = Array.from({ length: 14 }, (_, index) => {
    const day = new Date(start.getTime() - (13 - index) * DAY);
    return { key: stamp(day), date: day, orders: 0, reservations: 0 };
  });
  const bucket = (list, field) => {
    for (const row of list) {
      const day = days.find((entry) => entry.key === stamp(new Date(row.created_at || 0)));
      if (day) day[field] += 1;
    }
  };
  bucket(orders, "orders");
  bucket(reservations, "reservations");
  const total = days.reduce((sum, day) => sum + day.orders + day.reservations, 0);

  const head = h("div", { class: "card__head" },
    h("div", {}, h("h3", { class: "card__title" }, icon("arrow-up"), t("ordersChart")),
      h("p", { class: "card__sub" }, getLang() === "en" ? "Last 14 days, from the orders and bookings tables." : "آخر 14 يوم من جدولي الطلبات والحجوزات.")),
    total ? h("div", { class: "chart__legend" },
      h("span", {}, h("i", { class: "legend-dot" }), t("chartOrders")),
      h("span", {}, h("i", { class: "legend-dot", style: { background: "var(--wine, #7d4535)" } }), t("chartRes"))) : null,
  );

  if (!total) {
    return h("div", { class: "card" }, head,
      h("div", { class: "card__body" },
        h("p", { class: "muted small" }, t("chartEmpty")),
        h("p", { class: "tiny muted" }, getLang() === "en"
          ? "The chart starts drawing as soon as the first order or booking lands."
          : "الرسم هيبدأ يظهر أول ما يوصل أول طلب أو حجز.")));
  }

  const max = Math.max(1, ...days.map((day) => day.orders + day.reservations));
  return h("div", { class: "card" }, head,
    h("div", { class: "card__body" },
      h("div", { class: "chart" },
        h("div", { class: "chart__bars" }, ...days.map((day) => {
          const height = Math.round(((day.orders + day.reservations) / max) * 100);
          const label = `${day.key}: ${day.orders} ${t("chartOrders")} · ${day.reservations} ${t("chartRes")}`;
          return h("div", { class: "chart__bar", title: label },
            h("span", { style: { height: `${Math.max(3, height)}%`, opacity: day.orders + day.reservations ? "1" : "0.25" } }));
        })),
        h("div", { class: "chart__labels" }, ...days.map((day) => h("span", {},
          new Intl.DateTimeFormat(getLang() === "en" ? "en-GB" : "ar-EG-u-nu-latn", { day: "numeric" }).format(day.date)))),
      ),
    ));
}
