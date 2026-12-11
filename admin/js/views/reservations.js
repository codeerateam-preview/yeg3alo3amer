/* ==========================================================================
   views/reservations.js — table bookings: who, when, how many, and where the
   booking stands. Opening one shows the phone, the note and the change log.
   ========================================================================== */

import { h, icon, fmtDate, fmtDateTime, toast, emptyState, debounce, openLayer } from "../ui.js?v=r12121500";
import { t, getLang } from "../i18n.js?v=r12121500";
import * as api from "../api.js?v=r12121500";
import { pageHead, dataTable, toolbar, filterSelect, confirmDelete, statusBadge } from "./shared.js?v=r12121500";
import { describeAudit } from "./overview.js?v=r12121500";

const STATUSES = ["pending", "confirmed", "seated", "cancelled"];
const ui = { query: "", status: "all" };

export async function renderReservations({ navigate }) {
  const rows = await api.listReservations();
  const host = h("div", { class: "card" });

  function paint() {
    const term = ui.query.trim().toLowerCase();
    const visible = rows.filter((res) => {
      if (ui.status !== "all" && res.status !== ui.status) return false;
      if (!term) return true;
      return [res.id, res.name, res.phone].join(" ").toLowerCase().includes(term);
    });

    host.replaceChildren(
      toolbar({
        searchValue: ui.query,
        placeholder: getLang() === "en" ? "Search by name or phone…" : "ابحث بالاسم أو التليفون…",
        onSearch: debounce((value) => { ui.query = value; paint(); }, 200),
        filters: [filterSelect({
          value: ui.status, label: t("status"),
          options: [{ value: "all", label: t("all") }, ...STATUSES.map((status) => ({ value: status, label: t(status) }))],
          onChange: (value) => { ui.status = value; paint(); },
        })],
        count: getLang() === "en" ? `${visible.length} of ${rows.length}` : `${visible.length} من ${rows.length}`,
      }),
      dataTable({
        columns: [
          { label: t("customer"), render: (res) => h("div", { class: "cell-main" },
              h("span", { class: "cell-title" }, res.name),
              h("span", { class: "cell-sub", dir: "ltr" }, res.phone || "—")) },
          { label: t("date"), render: (res) => h("div", { class: "cell-main" },
              h("span", { class: "cell-title" }, fmtDate(res.date, getLang())),
              h("span", { class: "cell-sub" }, res.time)) },
          { label: t("people"), class: "num", render: (res) => String(res.people) },
          { label: t("createdAt"), render: (res) => h("span", { class: "cell-sub" }, fmtDateTime(res.created_at, getLang())) },
          { label: t("status"), render: (res) => statusBadge(res.status) },
        ],
        rows: visible,
        card: (res) => ({
          title: res.name,
          meta: [
            { icon: "calendar", text: `${fmtDate(res.date, getLang())} · ${res.time}` },
            { icon: "user", text: String(res.people) },
            { icon: "phone", text: res.phone || "—" },
          ],
          badge: statusBadge(res.status),
        }),
        actions: (res, inCard) => [
          h("button", { class: `btn btn--sm${inCard ? "" : " btn--ghost"}`, type: "button", onclick: () => detail(res) }, icon("eye"), h("span", {}, t("detail"))),
          h("button", { class: "btn btn--sm btn--danger", type: "button", onclick: (event) => remove(res, event.currentTarget) }, icon("trash"), h("span", { class: inCard ? "" : "sr-only" }, t("del"))),
        ],
        empty: emptyState({
          title: visible.length ? t("noResults") : t("emptyTitle"),
          text: visible.length ? "" : (getLang() === "en" ? "Bookings from the site land here as pending, waiting for your call." : "الحجوزات اللي بتيجي من الموقع بتظهر هنا منتظرة تأكيدك."),
          iconName: "calendar",
        }),
      }));
  }

  async function detail(res) {
    const history = await api.auditFor(res.id).catch(() => []);
    const statusSelect = h("select", { "aria-label": t("status") },
      ...STATUSES.map((status) => h("option", { value: status, selected: status === res.status }, t(status))));
    const save = h("button", { class: "btn btn--primary", type: "button" }, icon("check"), h("span", {}, t("updateStatus")));

    const body = h("div", { class: "form-section" },
      h("div", { class: "form-grid" },
        h("div", { class: "field" }, h("span", { class: "label" }, t("name")), h("div", { class: "strong" }, res.name)),
        h("div", { class: "field" }, h("span", { class: "label" }, t("phone")), h("div", { class: "strong", dir: "ltr" }, h("a", { href: `tel:${res.phone}` }, res.phone))),
        h("div", { class: "field" }, h("span", { class: "label" }, t("date")), h("div", { class: "strong" }, `${fmtDate(res.date, getLang())} · ${res.time}`)),
        h("div", { class: "field" }, h("span", { class: "label" }, t("people")), h("div", { class: "strong" }, String(res.people))),
        h("div", { class: "field" }, h("span", { class: "label" }, t("createdAt")), h("div", { class: "strong" }, fmtDateTime(res.created_at, getLang()))),
        h("div", { class: "field" }, h("span", { class: "label" }, t("status")), statusBadge(res.status)),
      ),
      res.note ? h("div", { class: "inline-note" }, icon("info"), h("span", {}, res.note)) : null,
      h("div", { class: "divider" }),
      h("div", { class: "row", style: { gap: "10px" } }, statusSelect, save),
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
        h("div", {}, h("h2", {}, res.name), h("p", {}, `${fmtDate(res.date, getLang())} · ${res.time}`)),
        h("button", { class: "icon-btn", type: "button", "aria-label": t("close"), onclick: () => layer.close() }, icon("x"))),
      h("div", { class: "modal__body" }, body),
      h("div", { class: "modal__foot" }, h("button", { class: "btn btn--ghost", type: "button", onclick: () => layer.close() }, t("close"))),
    ), { label: t("detail") });

    save.addEventListener("click", async () => {
      if (statusSelect.value === res.status) { layer.close(); return; }
      save.disabled = true;
      try {
        await api.setReservationStatus(res.id, statusSelect.value);
        toast(t("saved"), "ok");
        layer.close();
        navigate("reservations");
      } catch (error) {
        toast(error.message || t("failed"), "bad", 6000);
        save.disabled = false;
      }
    });
  }

  async function remove(res, button) {
    const done = await confirmDelete({ title: t("deleteRes"), name: `${res.name} — ${fmtDate(res.date, getLang())}`, button, onConfirm: () => api.deleteReservation(res.id) });
    if (done) navigate("reservations");
  }

  paint();

  return h("div", { class: "stack" },
    pageHead({
      title: t("reservations"),
      sub: getLang() === "en" ? "Bookings waiting for a call, and the ones already confirmed." : "الحجوزات اللي مستنية تأكيد، واللي اتأكدت.",
      actions: [h("button", { class: "btn", type: "button", onclick: () => navigate("reservations") }, icon("refresh"), h("span", {}, t("refresh")))],
    }),
    host,
  );
}
