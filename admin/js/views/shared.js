/* ==========================================================================
   views/shared.js — the pieces every screen repeats: page heads, KPI cards,
   status badges, the mode switch, one table that also renders as cards on a
   phone, the searchable toolbar, and the delete confirmation flow.
   ========================================================================== */

import { h, icon, clear, confirmAction, openLayer, toast, busy } from "../ui.js?v=r12119000";
import { t, getLang } from "../i18n.js?v=r12119000";

export function pageHead({ title, sub, actions = [] }) {
  return h("div", { class: "page-head" },
    h("div", { class: "page-head__text" },
      h("h1", { class: "page-title" }, title),
      sub ? h("p", { class: "page-sub" }, sub) : null),
    actions.length ? h("div", { class: "page-head__actions" }, ...actions) : null,
  );
}

export function kpi({ label, value, icon: iconName, hint, route, navigate, alert = false }) {
  const card = h("button", {
    class: `kpi${alert ? " kpi--alert" : ""}`, type: "button",
    onclick: route && navigate ? () => navigate(route) : null,
    style: { textAlign: "start", font: "inherit", cursor: route ? "pointer" : "default" },
  },
    h("div", { class: "kpi__top" },
      h("span", { class: "kpi__label" }, label),
      h("span", { class: "kpi__icon" }, icon(iconName))),
    h("div", { class: "kpi__value" }, String(value ?? 0)),
    hint ? h("div", { class: "kpi__hint" }, icon("star"), h("span", {}, hint)) : null,
  );
  return card;
}

const STATUS_KIND = {
  new: "warn", pending: "warn", confirmed: "ok", preparing: "info",
  done: "ok", seated: "ok", cancelled: "bad",
};

export function statusBadge(status) {
  const key = String(status || "");
  return h("span", { class: `badge badge--${STATUS_KIND[key] || ""}` }, h("span", { class: "dot" }), t(key) || key);
}

export function modeSwitch(mode, onChange) {
  const options = [["order", t("modeOrder")], ["reserve", t("modeReserve")], ["both", t("modeBoth")]];
  return h("div", { class: "segmented", role: "group", "aria-label": t("mode") },
    ...options.map(([value, label]) => h("button", {
      type: "button", "aria-pressed": String(mode === value),
      onclick: async (event) => {
        if (mode === value) return;
        const button = event.currentTarget;
        const group = button.parentElement;
        group.querySelectorAll("button").forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
        try {
          await onChange(value);
          toast(t("saved"), "ok", 1800);
        } catch (error) {
          toast(error.message || t("failed"), "bad");
          group.querySelectorAll("button").forEach((item) => item.setAttribute("aria-pressed", String(item.dataset.was === "1")));
        }
      },
    }, label)));
}

/** A compact list of records with an optional value and badge, used on the overview. */
export function recordList(rows) {
  return h("div", { class: "card__body", style: { display: "grid", gap: "2px" } },
    ...rows.map((row) => h("div", {
      class: "record__top",
      style: { padding: "10px 0", borderBottom: "1px dashed var(--line)", cursor: row.onClick ? "pointer" : "default" },
      onclick: row.onClick || null,
    },
      h("div", { class: "cell-main", style: { flex: "1 1 auto" } },
        h("div", { class: "record__title" }, row.title),
        h("div", { class: "record__meta" }, ...(row.meta || []).map((item) => h("span", {}, icon(item.icon), item.text)))),
      row.value ? h("div", { class: "strong nowrap" }, row.value) : null,
      row.badge || null,
    )));
}

/**
 * One data table. On a phone the same rows render as touch-sized cards
 * (`card(row)` returns { title, meta, badge, value }), so nothing scrolls
 * sideways and every action is reachable with a thumb.
 */
export function dataTable({ columns, rows, card, actions, empty, emptyText }) {
  if (!rows.length) {
    return empty || h("div", { class: "empty-state" },
      h("div", { class: "empty-state__icon" }, icon("info")),
      h("h3", {}, t("emptyTitle")),
      h("p", {}, emptyText || t("emptyText")));
  }

  const table = h("div", { class: "table-scroll" },
    h("table", { class: "data" },
      h("thead", {}, h("tr", {},
        ...columns.map((column) => h("th", { style: column.width ? { width: column.width } : null }, column.label)),
        actions ? h("th", { style: { width: "1%", textAlign: "end" } }, "") : null)),
      h("tbody", {}, ...rows.map((row) => h("tr", {},
        ...columns.map((column) => h("td", { class: column.class || null }, column.render(row))),
        actions ? h("td", {}, h("div", { class: "actions" }, ...actions(row))) : null)))));

  const cards = h("div", { class: "cards-list" },
    ...rows.map((row) => {
      const info = card(row);
      return h("div", { class: "record" },
        h("div", { class: "record__top" },
          info.thumb ? info.thumb : null,
          h("div", { class: "cell-main", style: { flex: "1 1 auto" } },
            h("div", { class: "record__title" }, info.title),
            h("div", { class: "record__meta" }, ...(info.meta || []).map((item) => h("span", {}, item.icon ? icon(item.icon) : null, item.text)))),
          info.badge || null),
        info.value ? h("div", { class: "strong small" }, info.value) : null,
        actions ? h("div", { class: "record__actions" }, ...actions(row, true)) : null);
    }));

  return h("div", {}, table, cards);
}

/** Toolbar with search, filters and a result count. */
export function toolbar({ searchValue = "", onSearch, placeholder, filters = [], count, extra = [] }) {
  return h("div", { class: "toolbar" },
    h("div", { class: "search" },
      icon("search"),
      h("input", {
        type: "search", value: searchValue, placeholder: placeholder || t("search"),
        "aria-label": t("search"), oninput: (event) => onSearch(event.target.value),
      })),
    filters.length ? h("div", { class: "filters" }, ...filters) : null,
    extra.length ? h("div", { class: "filters" }, ...extra) : null,
    count !== undefined ? h("span", { class: "toolbar__count" }, count) : null,
  );
}

export function filterSelect({ value, options, onChange, label }) {
  const select = h("select", { "aria-label": label || "" },
    ...options.map((option) => h("option", { value: option.value, selected: String(option.value) === String(value) }, option.label)));
  select.value = value;
  select.addEventListener("change", () => onChange(select.value));
  return select;
}

/** The delete flow: name the record, ask once, report the result. */
export async function confirmDelete({ title, name, onConfirm, button }) {
  const ok = await confirmAction({
    title, name,
    message: t("deleteWarn"),
    confirmLabel: t("del"),
    cancelLabel: t("cancel"),
    danger: true,
  });
  if (!ok) return false;
  if (button) busy(button, true);
  try {
    await onConfirm();
    toast(t("saved"), "ok", 2000);
    return true;
  } catch (error) {
    toast(error.message || t("failed"), "bad", 6000);
    return false;
  } finally {
    if (button) busy(button, false);
  }
}

/**
 * A modal form. `build(close)` returns { body, footer } and owns its own
 * validation; `onSubmit` runs with the submit button so it can go busy.
 */
export function formModal({ title, subtitle, body, footer, wide = false, onClose }) {
  const panel = h("div", { class: `modal${wide ? " modal--lg" : ""}`, role: "dialog", "aria-modal": "true" });
  const layer = openLayer(panel, { onClose, label: title });
  panel.append(
    h("div", { class: "modal__head" },
      h("div", {}, h("h2", {}, title), subtitle ? h("p", {}, subtitle) : null),
      h("button", { class: "icon-btn", type: "button", "aria-label": t("close"), onclick: () => layer.close() }, icon("x"))),
    h("div", { class: "modal__body" }, body),
    h("div", { class: "modal__foot" }, ...footer(layer.close)),
  );
  return layer;
}

export function sectionCard({ title, sub, icon: iconName, actions = [], body, flush = false, footer = null }) {
  return h("section", { class: "card" },
    h("div", { class: "card__head" },
      h("div", {}, h("h3", { class: "card__title" }, iconName ? icon(iconName) : null, title), sub ? h("p", { class: "card__sub" }, sub) : null),
      actions.length ? h("div", { class: "row row--tight" }, ...actions) : null),
    h("div", { class: flush ? "card__body card__body--flush" : "card__body" }, body),
    footer ? h("div", { class: "card__foot" }, ...footer) : null,
  );
}

export const th = (label) => h("th", {}, label);

/** "3 items" / "٣ أصناف" — used by the count labels. */
export function countLabel(count, one, many) {
  return getLang() === "en" ? `${count} ${count === 1 ? one : many}` : `${count} ${many}`;
}

export function clearNode(node) { return clear(node); }
