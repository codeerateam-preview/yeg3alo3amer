/* ==========================================================================
   views/activity.js — the change log. Every write to the database leaves a row
   here (the trigger in 0002_auth.sql), so "who changed what, and when" is a
   fact, not a guess.
   ========================================================================== */

import { h, icon, fmtDateTime, emptyState, toast, busy } from "../ui.js?v=r12121500";
import { t, getLang } from "../i18n.js?v=r12121500";
import * as api from "../api.js?v=r12121500";
import { pageHead, dataTable, toolbar, filterSelect } from "./shared.js?v=r12121500";
import { describeAudit, actionLabel, tableLabel, knownNames } from "../audit.js?v=r12121500";

const ACTIONS = [
  "menu_items", "menu_categories", "offers", "reviews", "gallery", "orders", "reservations", "site_settings",
];

export async function renderActivity({ navigate }) {
  let rows = await api.listAudit({ limit: 120 });
  /* Names for the ids in the log: the lists the owner has open, plus the three
     that carry customer names. Every list load remembers its own rows. */
  await Promise.all([
    api.list("menu").catch(() => []),
    api.list("offers").catch(() => []),
    api.list("gallery").catch(() => []),
    api.list("categories").catch(() => []),
    api.list("reviews").catch(() => []),
    api.listOrders().catch(() => []),
    api.listReservations().catch(() => []),
  ]);
  const names = knownNames();
  let filter = "all";
  const host = h("div", { class: "card" });
  const moreBtn = h("button", { class: "btn", type: "button" }, icon("chevron-down"), h("span", {}, t("loadMore")));

  const visible = () => rows.filter((row) => filter === "all" || String(row.action).startsWith(filter));

  function paint() {
    const list = visible();
    host.replaceChildren(
      toolbar({
        onSearch: () => {},
        placeholder: "",
        filters: [filterSelect({
          value: filter, label: t("action"),
          options: [{ value: "all", label: t("activityAll") }, ...ACTIONS.map((action) => ({ value: action, label: tableLabel(`${action}.x`) }))],
          onChange: (value) => { filter = value; paint(); },
        })],
        count: getLang() === "en" ? `${list.length} rows` : `${list.length} سطر`,
        extra: [],
      }),
      dataTable({
        columns: [
          { label: t("when"), render: (row) => h("div", { class: "cell-main" },
              h("span", { class: "cell-title" }, fmtDateTime(row.ts, getLang())),
              h("span", { class: "cell-sub" }, row.actor_email || row.actor || "—")) },
          { label: t("action"), render: (row) => h("span", { class: "badge badge--gold" }, actionLabel(row.action)) },
          { label: t("detail"), render: (row) => h("span", { class: "cell-sub cell-truncate" }, describeAudit(row, names, { action: false })) },
        ],
        rows: list,
        card: (row) => ({
          title: describeAudit(row, names, { action: false }),
          meta: [{ icon: "clock", text: fmtDateTime(row.ts, getLang()) }, { icon: "user", text: row.actor_email || row.actor || "—" }],
          badge: h("span", { class: "badge badge--gold" }, actionLabel(row.action)),
        }),
        empty: emptyState({ title: t("emptyTitle"), text: getLang() === "en" ? "Changes appear here as soon as anything is saved." : "أي تعديل بيتسجل هنا أول ما يتحفظ.", iconName: "history" }),
      }),
    );
  }

  moreBtn.addEventListener("click", async () => {
    const oldest = rows[rows.length - 1]?.ts;
    if (!oldest) return;
    busy(moreBtn, true, t("loading"));
    try {
      const next = await api.listAudit({ limit: 120, before: oldest });
      rows = rows.concat(next);
      paint();
      if (!next.length) toast(getLang() === "en" ? "That is the whole log." : "ده كل السجل.", "info");
    } catch (error) {
      toast(error.message || t("failed"), "bad");
    } finally {
      busy(moreBtn, false, t("loading"));
    }
  });

  paint();

  return h("div", { class: "stack" },
    pageHead({
      title: t("activity"),
      sub: getLang() === "en" ? "Every saved change, newest first, straight from the database trigger." : "كل تعديل اتحفظ، الأحدث الأول، جاي مباشرة من trigger الداتابيز.",
      actions: [h("button", { class: "btn", type: "button", onclick: () => navigate("activity") }, icon("refresh"), h("span", {}, t("refresh")))],
    }),
    host,
    h("div", { class: "row" }, moreBtn),
  );
}
