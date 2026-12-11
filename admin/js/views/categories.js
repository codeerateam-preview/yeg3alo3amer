/* ==========================================================================
   views/categories.js — the menu sections. A category that still has dishes
   cannot be deleted; the database says so and the screen repeats it plainly.
   ========================================================================== */

import { h, icon, field, readForm, toast, busy, emptyState } from "../ui.js?v=r12119000";
import { t, getLang } from "../i18n.js?v=r12119000";
import * as api from "../api.js?v=r12119000";
import { pageHead, dataTable, confirmDelete, formModal } from "./shared.js?v=r12119000";

export async function renderCategories({ navigate }) {
  const [categories, items] = await Promise.all([api.list("categories"), api.list("menu")]);
  const dishCount = (id) => items.filter((item) => item.category_id === id).length;

  function edit(row) {
    const values = row || { sort: categories.length ? Math.max(...categories.map((entry) => Number(entry.sort) || 0)) + 1 : 0, hidden: false };
    const fields = {
      ar: field({ label: t("arName"), name: "ar", value: values.ar || "", required: true }),
      en: field({ label: t("enName"), name: "en", value: values.en || "", required: true }),
      sort: field({ label: t("sort"), name: "sort", type: "number", value: values.sort ?? 0, min: 0, max: 9999 }),
    };
    const hidden = h("input", { type: "checkbox", name: "hidden" });
    hidden.checked = Boolean(values.hidden);
    const body = h("div", { class: "form-section" },
      h("div", { class: "form-grid" }, fields.ar.wrapper, fields.en.wrapper, fields.sort.wrapper),
      h("label", { class: "switch" }, hidden, h("span", { class: "switch__track", "aria-hidden": "true" }), h("span", {}, t("hidden"))),
      row ? h("p", { class: "tiny muted" }, getLang() === "en"
        ? `This section holds ${dishCount(row.id)} dishes.`
        : `القسم ده فيه ${dishCount(row.id)} صنف.`) : null,
    );

    const submit = h("button", { class: "btn btn--primary", type: "button", onclick: () => save() }, icon("check"), h("span", {}, t("save")));
    const layer = formModal({
      title: row ? t("editCategory") : t("newCategory"),
      body: h("form", { onsubmit: (event) => { event.preventDefault(); save(); } }, body),
      footer: (close) => [h("button", { class: "btn btn--ghost", type: "button", onclick: close }, t("cancel")), submit],
    });

    async function save() {
      Object.values(fields).forEach((item) => item.clearError());
      let invalid = false;
      if (!fields.ar.value.trim()) { fields.ar.setError(t("requiredField")); invalid = true; }
      if (!fields.en.value.trim()) { fields.en.setError(t("requiredField")); invalid = true; }
      if (invalid) return;
      const data = readForm(body);
      const payload = { ar: data.ar.trim(), en: data.en.trim(), sort: Number(data.sort) || 0, hidden: Boolean(data.hidden) };
      busy(submit, true, t("saving"));
      try {
        if (row) await api.update("categories", row.id, payload);
        else await api.create("categories", payload);
        toast(t("saved"), "ok");
        layer.close();
        navigate("categories");
      } catch (error) {
        toast(error.message || t("failed"), "bad", 6000);
        busy(submit, false, t("saving"));
      }
    }
  }

  async function remove(row, button) {
    const done = await confirmDelete({
      title: t("deleteCategory"), name: row.ar || row.en, button,
      onConfirm: () => api.remove("categories", row.id),
    });
    if (done) navigate("categories");
  }

  return h("div", { class: "stack" },
    pageHead({
      title: t("categories"),
      sub: getLang() === "en" ? "Sections appear in the menu tabs in this order. Hiding one removes it from the site, not from the database." : "الأقسام بتظهر في تابات المنيو بالترتيب ده. الإخفاء بيشيلها من الموقع بس.",
      actions: [h("button", { class: "btn btn--primary", type: "button", onclick: () => edit(null) }, icon("plus"), h("span", {}, t("newCategory")))],
    }),
    h("div", { class: "card" },
      dataTable({
        columns: [
          { label: t("arName"), render: (row) => h("div", { class: "cell-main" }, h("span", { class: "cell-title" }, row.ar), h("span", { class: "cell-sub" }, row.en)) },
          { label: t("count"), class: "num", render: (row) => String(dishCount(row.id)) },
          { label: t("sort"), class: "num", render: (row) => String(row.sort ?? 0) },
          { label: t("status"), render: (row) => row.hidden ? h("span", { class: "badge badge--bad" }, t("hidden")) : h("span", { class: "badge badge--ok" }, t("visible")) },
        ],
        rows: categories,
        card: (row) => ({
          title: row.ar,
          meta: [{ icon: "book", text: `${dishCount(row.id)} ${getLang() === "en" ? "dishes" : "صنف"}` }, { icon: "layers", text: row.en }],
          badge: row.hidden ? h("span", { class: "badge badge--bad" }, t("hidden")) : h("span", { class: "badge badge--ok" }, t("visible")),
        }),
        actions: (row, inCard) => [
          h("button", { class: `btn btn--sm${inCard ? "" : " btn--ghost"}`, type: "button", onclick: () => edit(row) }, icon("edit"), h("span", {}, t("edit"))),
          h("button", { class: "btn btn--sm btn--danger", type: "button", onclick: (event) => remove(row, event.currentTarget) }, icon("trash"), h("span", { class: inCard ? "" : "sr-only" }, t("del"))),
        ],
        empty: emptyState({
          title: t("emptyTitle"),
          text: getLang() === "en" ? "Sections group the menu: grills, tagines, drinks…" : "الأقسام بتجمع المنيو: مشويات، طواجن، مشروبات…",
          actionLabel: t("newCategory"), iconName: "layers",
          onAction: () => edit(null),
        }),
      })),
  );
}
