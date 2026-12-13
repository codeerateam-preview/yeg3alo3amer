/* ==========================================================================
   views/menu.js — the menu, with search, a category filter, inline
   availability switches, and a real photo field that uploads to Storage.
   ========================================================================== */

import { h, icon, money, field, switchField, readForm, toast, busy, emptyState, debounce } from "../ui.js?v=r12121500";
import { t, getLang } from "../i18n.js?v=r12121500";
import * as api from "../api.js?v=r12121500";
import { imageField, collectLibrary } from "../upload.js?v=r12121500";
import { pageHead, dataTable, toolbar, filterSelect, confirmDelete, formModal, sectionCard } from "./shared.js?v=r12121500";

const ui = { query: "", category: "all", state: "all" };

export async function renderMenu({ navigate }) {
  /* Arriving on the page always shows the whole menu: a search left over from
     the last visit used to hide all thirteen dishes with the box off screen. */
  ui.query = "";
  ui.category = "all";
  ui.state = "all";
  const [items, categories, offers, gallery, settings] = await Promise.all([
    api.list("menu"),
    api.list("categories"),
    api.list("offers").catch(() => []),
    api.list("gallery").catch(() => []),
    api.state.settings ? Promise.resolve(api.state.settings) : api.getSettings().catch(() => ({})),
  ]);

  const library = collectLibrary({ menu: items, offers, gallery, logo: settings?.site?.logo || "" });
  const body = h("div");
  const host = h("div", { class: "card" });

  const paint = () => {
    const query = ui.query.trim().toLowerCase();
    const rows = items.filter((item) => {
      if (ui.category !== "all" && item.category_id !== ui.category) return false;
      if (ui.state === "available" && !item.available) return false;
      if (ui.state === "unavailable" && item.available) return false;
      if (ui.state === "hidden" && !item.hidden) return false;
      if (!query) return true;
      return [item.ar, item.en, item.desc_ar, item.desc_en].join(" ").toLowerCase().includes(query);
    });

    const table = dataTable({
      columns: [
        { label: t("image"), width: "64px", render: (row) => row.image
            ? h("img", { class: "row-thumb", src: api.imageUrl(row.image, { relative: true }), alt: "", loading: "lazy" })
            : h("div", { class: "row-thumb row-thumb--empty" }, icon("image")) },
        { label: t("name"), render: (row) => h("div", { class: "cell-main" },
            h("span", { class: "cell-title" }, row.ar || row.en),
            h("span", { class: "cell-sub" }, row.en || "")) },
        { label: t("category"), render: (row) => {
            const category = categories.find((entry) => entry.id === row.category_id);
            return h("span", { class: "badge" }, category ? (getLang() === "ar" ? category.ar : category.en) : row.category_id);
          } },
        { label: t("price"), class: "num", render: (row) => `${money(row.price)} EGP` },
        { label: t("available"), render: (row) => toggle(row, "available") },
        { label: t("hidden"), render: (row) => toggle(row, "hidden", true) },
        { label: t("sort"), class: "num", render: (row) => String(row.sort ?? 0) },
      ],
      rows,
      card: (row) => ({
        thumb: row.image
          ? h("img", { class: "row-thumb", src: api.imageUrl(row.image, { relative: true }), alt: "" })
          : h("div", { class: "row-thumb row-thumb--empty" }, icon("image")),
        title: row.ar || row.en,
        meta: [
          { icon: "tag", text: `${money(row.price)} EGP` },
          { icon: "layers", text: (categories.find((entry) => entry.id === row.category_id) || {}).ar || row.category_id },
          { icon: row.available ? "eye" : "eye-off", text: row.available ? t("available") : t("hidden") },
        ],
        badge: row.hidden ? h("span", { class: "badge badge--bad" }, t("hidden")) : null,
      }),
      actions: (row, inCard) => [
        h("button", { class: `btn btn--sm${inCard ? "" : " btn--ghost"}`, type: "button", onclick: () => edit(row) }, icon("edit"), h("span", {}, t("edit"))),
        h("button", { class: "btn btn--sm btn--danger", type: "button", onclick: (event) => remove(row, event.currentTarget) }, icon("trash"), h("span", { class: inCard ? "" : "sr-only" }, t("del"))),
      ],
      empty: emptyState({
        title: t("emptyTitle"),
        text: getLang() === "en" ? "Add the first dish, with a photo, from the button above." : "ابدأ بإضافة أول صنف، ومعاه صورته، من الزرار فوق.",
        actionLabel: t("newDish"), iconName: "book",
        onAction: () => edit(null),
      }),
    });

    const bar = toolbar({
      searchValue: ui.query,
      placeholder: getLang() === "en" ? "Search dishes…" : "ابحث في الأصناف…",
      onSearch: debounce((value) => { ui.query = value; paint(); }, 200),
      filters: [
        h("label", { class: "filter-field" }, h("span", { class: "filter-field__label" }, t("category")), filterSelect({
          value: ui.category, label: t("category"),
          options: [{ value: "all", label: t("all") }, ...categories.map((category) => ({ value: category.id, label: getLang() === "ar" ? category.ar : category.en }))],
          onChange: (value) => { ui.category = value; paint(); },
        })),
        h("label", { class: "filter-field" }, h("span", { class: "filter-field__label" }, t("status")), filterSelect({
          value: ui.state, label: t("status"),
          options: [
            { value: "all", label: t("all") },
            { value: "available", label: t("available") },
            { value: "unavailable", label: t("available") + " ✕" },
            { value: "hidden", label: t("hidden") },
          ],
          onChange: (value) => { ui.state = value; paint(); },
        })),
      ],
      count: getLang() === "en" ? `${rows.length} of ${items.length}` : `${rows.length} من ${items.length}`,
    });

    host.replaceChildren(bar, table);
    if (!rows.length && items.length) {
      host.replaceChildren(bar, emptyState({ title: t("noResults"), text: "", iconName: "search" }));
    }
  };

  const toggle = (row, key, invert = false) => {
    const input = h("input", { type: "checkbox", checked: Boolean(row[key]) });
    input.checked = Boolean(row[key]);
    const wrap = h("label", { class: "switch", title: key === "available" ? t("available") : t("hidden") },
      input, h("span", { class: "switch__track", "aria-hidden": "true" }));
    input.addEventListener("change", async () => {
      const next = input.checked;
      input.disabled = true;
      try {
        const patch = { [key]: next };
        if (key === "available" && next) patch.hidden = row.hidden;
        await api.update("menu", row.id, patch);
        row[key] = next;
        toast(t("saved"), "ok", 1600);
      } catch (error) {
        input.checked = !next;
        toast(error.message || t("failed"), "bad");
      } finally {
        input.disabled = false;
      }
    });
    if (invert) wrap.style.opacity = row.hidden ? "1" : "0.75";
    return wrap;
  };

  function edit(row) {
    const values = row || { available: true, hidden: false, sort: 0, price: "" };
    const fields = {
      ar: field({ label: t("arName"), name: "ar", value: values.ar || "", required: true, wide: false }),
      en: field({ label: t("enName"), name: "en", value: values.en || "", required: true }),
      category: field({
        label: t("category"), name: "category_id", type: "select", value: values.category_id || categories[0]?.id || "",
        options: categories.map((category) => ({ value: category.id, label: getLang() === "ar" ? category.ar : category.en })),
        required: true,
      }),
      price: field({ label: `${t("price")} (EGP)`, name: "price", type: "number", value: values.price ?? "", required: true, min: 0, max: 100000, step: "0.01" }),
      sort: field({ label: t("sort"), name: "sort", type: "number", value: values.sort ?? 0, min: 0, max: 9999, hint: getLang() === "en" ? "Lower numbers come first." : "الأرقام الأصغر بتظهر الأول." }),
      descAr: field({ label: t("arDesc"), name: "desc_ar", type: "textarea", value: values.desc_ar || "", wide: true }),
      descEn: field({ label: t("enDesc"), name: "desc_en", type: "textarea", value: values.desc_en || "", wide: true }),
    };
    const photo = imageField({ value: values.image || "", library, onChange: () => {} });
    const available = switchField({ label: t("available"), name: "available", checked: values.available !== false && values.available !== 0 });
    const hidden = switchField({ label: t("hidden"), name: "hidden", checked: Boolean(values.hidden) });

    const body = h("div", { class: "form-section" },
      h("div", { class: "form-grid" }, fields.ar.wrapper, fields.en.wrapper, fields.category.wrapper, fields.price.wrapper, fields.sort.wrapper),
      h("div", { class: "form-grid" }, fields.descAr.wrapper, fields.descEn.wrapper),
      h("div", { class: "divider" }),
      h("div", { class: "row", style: { gap: "18px" } }, available.wrapper, hidden.wrapper),
      photo.wrapper,
    );

    const submit = h("button", { class: "btn btn--primary", type: "button", onclick: () => save() }, icon("check"), h("span", {}, t("save")));
    const layer = formModal({
      title: row ? t("editDish") : t("newDish"),
      subtitle: getLang() === "en" ? "Both languages are required — the site shows one at a time." : "الاسم مطلوب بالعربي والإنجليزي — الموقع بيعرض واحدة حسب اللغة.",
      body: h("form", { id: "dishForm", onsubmit: (event) => { event.preventDefault(); save(); } }, body),
      footer: (close) => [
        h("button", { class: "btn btn--ghost", type: "button", onclick: close }, t("cancel")),
        submit,
      ],
      wide: true,
    });

    async function save() {
      Object.values(fields).forEach((item) => item.clearError());
      let invalid = false;
      if (!fields.ar.value.trim()) { fields.ar.setError(t("requiredField")); invalid = true; }
      if (!fields.en.value.trim()) { fields.en.setError(t("requiredField")); invalid = true; }
      const price = Number(fields.price.value);
      if (fields.price.value === "" || !Number.isFinite(price) || price < 0 || price > 100000) {
        fields.price.setError(t("invalidNumber")); invalid = true;
      }
      if (!fields.category.value) { fields.category.setError(t("requiredField")); invalid = true; }
      if (invalid) return;

      const data = readForm(body);
      const payload = {
        ar: data.ar.trim(), en: data.en.trim(),
        category_id: data.category_id, price: Number(data.price),
        sort: Number(data.sort) || 0,
        desc_ar: data.desc_ar || "", desc_en: data.desc_en || "",
        image: photo.value || "",
        available: available.value, hidden: hidden.value,
      };
      busy(submit, true, t("saving"));
      try {
        if (row) await api.update("menu", row.id, payload);
        else await api.create("menu", payload);
        toast(t("saved"), "ok");
        layer.close();
        navigate("menu");
      } catch (error) {
        toast(error.message || t("failed"), "bad", 6000);
        busy(submit, false, t("saving"));
      }
    }
  }

  async function remove(row, button) {
    const done = await confirmDelete({
      title: t("deleteDish"), name: row.ar || row.en, button,
      onConfirm: () => api.remove("menu", row.id),
    });
    if (done) navigate("menu");
  }

  paint();

  return h("div", { class: "stack" },
    pageHead({
      title: t("menu"),
      sub: getLang() === "en" ? "Every dish on the public menu, in both languages, with its photo and availability." : "كل صنف على منيو الموقع، بالعربي والإنجليزي، بصورته وحالته.",
      actions: [h("button", { class: "btn btn--primary", type: "button", onclick: () => edit(null) }, icon("plus"), h("span", {}, t("newDish")))],
    }),
    host,
  );
}
