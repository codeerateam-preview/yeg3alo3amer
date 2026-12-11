/* ==========================================================================
   views/reviews.js — guest reviews. Nothing reaches the public page until it
   is published here; the average on the site is computed from published rows.
   ========================================================================== */

import { h, icon, field, readForm, toast, busy, emptyState, debounce } from "../ui.js?v=r12120400";
import { t, getLang } from "../i18n.js?v=r12120400";
import * as api from "../api.js?v=r12120400";
import { pageHead, dataTable, toolbar, filterSelect, confirmDelete, formModal } from "./shared.js?v=r12120400";

const ui = { query: "", state: "all" };

export async function renderReviews({ navigate }) {
  const reviews = await api.list("reviews");
  const host = h("div", { class: "card" });
  const stars = (count) => h("span", { class: "nowrap", style: { color: "var(--gold-ink)", letterSpacing: "1px" } }, "★".repeat(Number(count) || 0) + "☆".repeat(Math.max(0, 5 - Number(count || 0))));

  function paint() {
    const term = ui.query.trim().toLowerCase();
    const rows = reviews.filter((review) => {
      if (ui.state === "published" && !review.published) return false;
      if (ui.state === "hidden" && review.published) return false;
      if (!term) return true;
      return [review.name_ar, review.name_en, review.text_ar, review.text_en].join(" ").toLowerCase().includes(term);
    });

    host.replaceChildren(
      toolbar({
        searchValue: ui.query,
        placeholder: getLang() === "en" ? "Search reviews…" : "ابحث في التقييمات…",
        onSearch: debounce((value) => { ui.query = value; paint(); }, 200),
        filters: [filterSelect({
          value: ui.state, label: t("status"),
          options: [{ value: "all", label: t("all") }, { value: "published", label: t("published") }, { value: "hidden", label: t("hidden") }],
          onChange: (value) => { ui.state = value; paint(); },
        })],
        count: getLang() === "en" ? `${rows.length} of ${reviews.length}` : `${rows.length} من ${reviews.length}`,
      }),
      dataTable({
        columns: [
          { label: t("name"), render: (review) => h("div", { class: "cell-main" },
              h("span", { class: "cell-title" }, review.name_ar || review.name_en),
              h("span", { class: "cell-sub" }, review.name_en || "")) },
          { label: t("stars"), render: (review) => stars(review.stars) },
          { label: t("date"), render: (review) => review.date || "—" },
          { label: t("arDesc"), render: (review) => h("span", { class: "cell-sub cell-truncate" }, review.text_ar || review.text_en || "") },
          { label: t("published"), render: (review) => toggle(review) },
        ],
        rows,
        card: (review) => ({
          title: review.name_ar || review.name_en,
          meta: [{ icon: "star", text: `${review.stars}/5` }, { icon: "calendar", text: review.date || "—" }],
          value: h("span", { class: "small muted cell-truncate" }, review.text_ar || review.text_en || ""),
          badge: review.published ? h("span", { class: "badge badge--ok" }, t("published")) : h("span", { class: "badge badge--warn" }, t("pending")),
        }),
        actions: (review, inCard) => [
          h("button", { class: `btn btn--sm${inCard ? "" : " btn--ghost"}`, type: "button", onclick: () => edit(review) }, icon("edit"), h("span", {}, t("edit"))),
          h("button", { class: "btn btn--sm btn--danger", type: "button", onclick: (event) => remove(review, event.currentTarget) }, icon("trash"), h("span", { class: inCard ? "" : "sr-only" }, t("del"))),
        ],
        empty: emptyState({
          title: t("emptyTitle"),
          text: getLang() === "en" ? "Add a guest review, then publish it when you are happy with the wording." : "أضف تقييم زائر، وبعدين انشره لما تطمن على صياغته.",
          actionLabel: t("newReview"), iconName: "star",
          onAction: () => edit(null),
        }),
      }));
  }

  const toggle = (review) => {
    const input = h("input", { type: "checkbox" });
    input.checked = Boolean(review.published);
    const wrap = h("label", { class: "switch" }, input, h("span", { class: "switch__track", "aria-hidden": "true" }));
    input.addEventListener("change", async () => {
      input.disabled = true;
      try {
        await api.update("reviews", review.id, { published: input.checked });
        review.published = input.checked;
        toast(t("saved"), "ok", 1600);
      } catch (error) {
        input.checked = !input.checked;
        toast(error.message || t("failed"), "bad");
      } finally {
        input.disabled = false;
      }
    });
    return wrap;
  };

  function edit(review) {
    const values = review || { stars: 5, date: new Date().toISOString().slice(0, 10), published: false, sort: 0 };
    const fields = {
      nameAr: field({ label: `${t("name")} (ع)`, name: "name_ar", value: values.name_ar || "", required: true }),
      nameEn: field({ label: `${t("name")} (EN)`, name: "name_en", value: values.name_en || "", required: true }),
      stars: field({ label: t("stars"), name: "stars", type: "number", value: values.stars ?? 5, min: 1, max: 5, required: true }),
      date: field({ label: t("date"), name: "date", type: "date", value: values.date || "" }),
      textAr: field({ label: t("arDesc"), name: "text_ar", type: "textarea", value: values.text_ar || "", wide: true, required: true }),
      textEn: field({ label: t("enDesc"), name: "text_en", type: "textarea", value: values.text_en || "", wide: true, required: true }),
    };
    const published = h("input", { type: "checkbox", name: "published" });
    published.checked = Boolean(values.published);
    const body = h("div", { class: "form-section" },
      h("div", { class: "form-grid" }, fields.nameAr.wrapper, fields.nameEn.wrapper, fields.stars.wrapper, fields.date.wrapper, fields.textAr.wrapper, fields.textEn.wrapper),
      h("label", { class: "switch" }, published, h("span", { class: "switch__track", "aria-hidden": "true" }), h("span", {}, t("published"))),
    );

    const submit = h("button", { class: "btn btn--primary", type: "button", onclick: () => save() }, icon("check"), h("span", {}, t("save")));
    const layer = formModal({
      title: review ? t("editReview") : t("newReview"),
      body: h("form", { onsubmit: (event) => { event.preventDefault(); save(); } }, body),
      footer: (close) => [h("button", { class: "btn btn--ghost", type: "button", onclick: close }, t("cancel")), submit],
      wide: true,
    });

    async function save() {
      Object.values(fields).forEach((item) => item.clearError());
      let invalid = false;
      for (const key of ["nameAr", "nameEn", "textAr", "textEn"]) {
        if (!fields[key].value.trim()) { fields[key].setError(t("requiredField")); invalid = true; }
      }
      const count = Number(fields.stars.value);
      if (!Number.isFinite(count) || count < 1 || count > 5) { fields.stars.setError(t("invalidNumber")); invalid = true; }
      if (invalid) return;
      const data = readForm(body);
      const payload = {
        name_ar: data.name_ar.trim(), name_en: data.name_en.trim(),
        stars: Number(data.stars), date: data.date || null,
        text_ar: data.text_ar.trim(), text_en: data.text_en.trim(),
        published: Boolean(data.published), sort: Number(values.sort) || 0,
      };
      busy(submit, true, t("saving"));
      try {
        if (review) await api.update("reviews", review.id, payload);
        else await api.create("reviews", payload);
        toast(t("saved"), "ok");
        layer.close();
        navigate("reviews");
      } catch (error) {
        toast(error.message || t("failed"), "bad", 6000);
        busy(submit, false, t("saving"));
      }
    }
  }

  async function remove(review, button) {
    const done = await confirmDelete({ title: t("deleteReview"), name: review.name_ar || review.name_en, button, onConfirm: () => api.remove("reviews", review.id) });
    if (done) navigate("reviews");
  }

  paint();

  return h("div", { class: "stack" },
    pageHead({
      title: t("reviews"),
      sub: getLang() === "en" ? "Only published reviews appear on the site, and the average rating is computed from them." : "التقييمات المنشورة بس هي اللي بتظهر على الموقع، والمتوسط بيتحسب منها.",
      actions: [h("button", { class: "btn btn--primary", type: "button", onclick: () => edit(null) }, icon("plus"), h("span", {}, t("newReview")))],
    }),
    host,
  );
}
