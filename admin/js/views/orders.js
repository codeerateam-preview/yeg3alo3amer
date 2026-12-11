/* ==========================================================================
   views/orders.js — what customers ordered. Search, filter, open one, move its
   status, read the change log the database keeps for it.
   ========================================================================== */

import { h, icon, money, fmtDateTime, toast, emptyState, debounce, openLayer } from "../ui.js?v=r12118300";
import { t, getLang } from "../i18n.js?v=r12118300";
import * as api from "../api.js?v=r12118300";
import { pageHead, dataTable, toolbar, filterSelect, confirmDelete, statusBadge } from "./shared.js?v=r12118300";
import { describeAudit } from "./overview.js?v=r12118300";

const STATUSES = ["new", "confirmed", "preparing", "done", "cancelled"];
const ui = { query: "", status: "all" };

export async function renderOrders({ navigate }) {
  const orders = await api.listOrders();
  const host = h("div", { class: "card" });

  const itemsOf = (order) => {
    try { return Array.isArray(order.items) ? order.items : JSON.parse(order.items || "[]"); } catch { return []; }
  };

  function paint() {
    const term = ui.query.trim().toLowerCase();
    const rows = orders.filter((order) => {
      if (ui.status !== "all" && order.status !== ui.status) return false;
      if (!term) return true;
      return [order.id, order.customer_name, order.phone].join(" ").toLowerCase().includes(term);
    });

    host.replaceChildren(
      toolbar({
        searchValue: ui.query,
        placeholder: getLang() === "en" ? "Search by name, phone or order number…" : "ابحث بالاسم أو التليفون أو رقم الطلب…",
        onSearch: debounce((value) => { ui.query = value; paint(); }, 200),
        filters: [filterSelect({
          value: ui.status, label: t("status"),
          options: [{ value: "all", label: t("all") }, ...STATUSES.map((status) => ({ value: status, label: t(status) }))],
          onChange: (value) => { ui.status = value; paint(); },
        })],
        count: getLang() === "en" ? `${rows.length} of ${orders.length}` : `${rows.length} من ${orders.length}`,
      }),
      dataTable({
        columns: [
          { label: t("orderNo"), render: (order) => h("div", { class: "cell-main" },
              h("span", { class: "cell-title tabular" }, String(order.id).slice(-8).toUpperCase()),
              h("span", { class: "cell-sub" }, fmtDateTime(order.created_at, getLang()))) },
          { label: t("customer"), render: (order) => h("div", { class: "cell-main" },
              h("span", { class: "cell-title" }, order.customer_name || (getLang() === "en" ? "Guest" : "زائر")),
              h("span", { class: "cell-sub", dir: "ltr" }, order.phone || "—")) },
          { label: t("items"), render: (order) => h("span", { class: "cell-sub" }, itemsOf(order).map((item) => `${item.qty}× ${item.name}`).join(" · ") || "—") },
          { label: t("total"), class: "num", render: (order) => `${money(order.total)} EGP` },
          { label: t("status"), render: (order) => statusBadge(order.status) },
        ],
        rows,
        card: (order) => ({
          title: `${t("orderNo")} ${String(order.id).slice(-6).toUpperCase()}`,
          meta: [
            { icon: "user", text: order.customer_name || (getLang() === "en" ? "Guest" : "زائر") },
            { icon: "phone", text: order.phone || "—" },
            { icon: "clock", text: fmtDateTime(order.created_at, getLang()) },
          ],
          value: `${money(order.total)} EGP`,
          badge: statusBadge(order.status),
        }),
        actions: (order, inCard) => [
          h("button", { class: `btn btn--sm${inCard ? "" : " btn--ghost"}`, type: "button", onclick: () => detail(order) }, icon("eye"), h("span", {}, t("detail"))),
          h("button", { class: "btn btn--sm btn--danger", type: "button", onclick: (event) => remove(order, event.currentTarget) }, icon("trash"), h("span", { class: inCard ? "" : "sr-only" }, t("del"))),
        ],
        empty: emptyState({
          title: rows.length ? t("noResults") : t("emptyTitle"),
          text: rows.length ? "" : (getLang() === "en" ? "Orders placed on the site land here the moment the customer sends them." : "الطلبات اللي بتتبعت من الموقع بتظهر هنا فورًا."),
          iconName: "receipt",
        }),
      }));
  }

  async function detail(order) {
    const items = itemsOf(order);
    const history = await api.auditFor(order.id).catch(() => []);
    const statusSelect = h("select", { "aria-label": t("status") },
      ...STATUSES.map((status) => h("option", { value: status, selected: status === order.status }, t(status))));
    const saveStatus = h("button", { class: "btn btn--primary", type: "button" }, icon("check"), h("span", {}, t("updateStatus")));

    const body = h("div", { class: "form-section" },
      h("div", { class: "form-grid" },
        h("div", { class: "field" }, h("span", { class: "label" }, t("customer")), h("div", { class: "strong" }, order.customer_name || "—")),
        h("div", { class: "field" }, h("span", { class: "label" }, t("phone")), h("div", { class: "strong", dir: "ltr" }, order.phone || "—")),
        h("div", { class: "field" }, h("span", { class: "label" }, t("createdAt")), h("div", { class: "strong" }, fmtDateTime(order.created_at, getLang()))),
        h("div", { class: "field" }, h("span", { class: "label" }, t("status")), statusBadge(order.status)),
      ),
      order.note ? h("div", { class: "inline-note" }, icon("info"), h("span", {}, order.note)) : null,
      h("div", { class: "divider" }),
      h("h3", { class: "form-section__title" }, t("items")),
      h("div", { class: "table-scroll", style: { display: "block" } },
        h("table", { class: "data" },
          h("thead", {}, h("tr", {}, h("th", {}, t("items")), h("th", { class: "num" }, "×"), h("th", { class: "num" }, t("price")), h("th", { class: "num" }, t("total")))),
          h("tbody", {}, ...items.map((item) => h("tr", {},
            h("td", {}, item.name),
            h("td", { class: "num" }, String(item.qty)),
            h("td", { class: "num" }, money(item.price)),
            h("td", { class: "num strong" }, money(item.line ?? (Number(item.price) * Number(item.qty)))))),
            h("tr", {}, h("td", { colspan: "3", class: "strong" }, t("total")), h("td", { class: "num strong" }, `${money(order.total)} EGP`))))),
      h("div", { class: "divider" }),
      h("div", { class: "row", style: { gap: "10px" } }, statusSelect, saveStatus),
      h("div", { class: "divider" }),
      h("h3", { class: "form-section__title" }, t("history")),
      history.length
        ? h("ul", { class: "feed" }, ...history.map((row) => h("li", {},
            h("span", { class: "feed__dot" }),
            h("div", { class: "feed__body" },
              h("span", { class: "feed__text" }, describeAudit(row)),
              h("span", { class: "feed__time" }, `${row.actor_email || row.actor || "—"} · ${fmtDateTime(row.ts, getLang())}`)))))
        : h("p", { class: "muted small" }, getLang() === "en" ? "No changes recorded yet." : "مفيش تغييرات متسجلة بعد."),
    );

    const layer = openLayer(h("div", { class: "modal", role: "dialog", "aria-modal": "true" },
      h("div", { class: "modal__head" },
        h("div", {}, h("h2", {}, `${t("orderNo")} ${String(order.id).slice(-8).toUpperCase()}`), h("p", {}, fmtDateTime(order.created_at, getLang()))),
        h("button", { class: "icon-btn", type: "button", "aria-label": t("close"), onclick: () => layer.close() }, icon("x"))),
      h("div", { class: "modal__body" }, body),
      h("div", { class: "modal__foot" }, h("button", { class: "btn btn--ghost", type: "button", onclick: () => layer.close() }, t("close"))),
    ), { label: t("detail") });

    saveStatus.addEventListener("click", async () => {
      if (statusSelect.value === order.status) { layer.close(); return; }
      saveStatus.disabled = true;
      try {
        await api.setOrderStatus(order.id, statusSelect.value);
        toast(t("saved"), "ok");
        layer.close();
        navigate("orders");
      } catch (error) {
        toast(error.message || t("failed"), "bad", 6000);
        saveStatus.disabled = false;
      }
    });
  }

  async function remove(order, button) {
    const done = await confirmDelete({
      title: t("deleteOrder"), name: `${String(order.id).slice(-8).toUpperCase()} — ${order.customer_name || ""}`, button,
      onConfirm: () => api.deleteOrder(order.id),
    });
    if (done) navigate("orders");
  }

  paint();

  return h("div", { class: "stack" },
    pageHead({
      title: t("orders"),
      sub: getLang() === "en" ? "Every order the site recorded, newest first." : "كل طلب سجّله الموقع، الأحدث الأول.",
      actions: [h("button", { class: "btn", type: "button", onclick: () => navigate("orders") }, icon("refresh"), h("span", {}, t("refresh")))],
    }),
    host,
  );
}
