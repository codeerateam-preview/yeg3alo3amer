/* ==========================================================================
   views/offers.js — the meal deals: price, what is in them, how many people,
   when they run, and which one is featured on the site.
   ========================================================================== */

import { h, icon, money, field, switchField, readForm, toast, busy, emptyState, debounce } from "../ui.js?v=r12119000";
import { t, getLang } from "../i18n.js?v=r12119000";
import * as api from "../api.js?v=r12119000";
import { imageField, collectLibrary } from "../upload.js?v=r12119000";
import { pageHead, dataTable, toolbar, confirmDelete, formModal } from "./shared.js?v=r12119000";

let query = "";

export async function renderOffers({ navigate }) {
  const [offers, menu, gallery, settings] = await Promise.all([
    api.list("offers"),
    api.list("menu").catch(() => []),
    api.list("gallery").catch(() => []),
    api.state.settings ? Promise.resolve(api.state.settings) : api.getSettings().catch(() => ({})),
  ]);
  const library = collectLibrary({ menu, offers, gallery, logo: settings?.site?.logo || "" });
  const host = h("div", { class: "card" });

  const paint = () => {
    const term = query.trim().toLowerCase();
    const rows = offers.filter((offer) => !term || [offer.ar, offer.en, offer.desc_ar, offer.desc_en].join(" ").toLowerCase().includes(term));

    host.replaceChildren(
      toolbar({
        searchValue: query,
        placeholder: getLang() === "en" ? "Search offers…" : "ابحث في العروض…",
        onSearch: debounce((value) => { query = value; paint(); }, 200),
        count: getLang() === "en" ? `${rows.length} of ${offers.length}` : `${rows.length} من ${offers.length}`,
      }),
      dataTable({
        columns: [
          { label: t("image"), width: "64px", render: (row) => row.image
              ? h("img", { class: "row-thumb", src: api.imageUrl(row.image, { relative: true }), alt: "", loading: "lazy" })
              : h("div", { class: "row-thumb row-thumb--empty" }, icon("image")) },
          { label: t("name"), render: (row) => h("div", { class: "cell-main" },
              h("span", { class: "cell-title" }, row.ar || row.en),
              h("span", { class: "cell-sub" }, (row.people_ar || row.people_en || "").toString())) },
          { label: t("price"), class: "num", render: (row) => `${money(row.price)} EGP` },
          { label: t("starts"), render: (row) => row.starts_at || "—" },
          { label: t("ends"), render: (row) => row.ends_at || "—" },
          { label: t("active"), render: (row) => toggle(row, "active") },
          { label: t("featured"), render: (row) => toggle(row, "featured") },
        ],
        rows,
        card: (row) => ({
          thumb: row.image ? h("img", { class: "row-thumb", src: api.imageUrl(row.image, { relative: true }), alt: "" }) : null,
          title: row.ar || row.en,
          meta: [
            { icon: "tag", text: `${money(row.price)} EGP` },
            { icon: "user", text: row.people_ar || row.people_en || "—" },
            { icon: "calendar", text: `${row.starts_at || "—"} → ${row.ends_at || "—"}` },
          ],
          badge: row.active ? h("span", { class: "badge badge--ok" }, t("active")) : h("span", { class: "badge badge--bad" }, t("hidden")),
        }),
        actions: (row, inCard) => [
          h("button", { class: `btn btn--sm${inCard ? "" : " btn--ghost"}`, type: "button", onclick: () => edit(row) }, icon("edit"), h("span", {}, t("edit"))),
          h("button", { class: "btn btn--sm btn--danger", type: "button", onclick: (event) => remove(row, event.currentTarget) }, icon("trash"), h("span", { class: inCard ? "" : "sr-only" }, t("del"))),
        ],
        empty: emptyState({
          title: t("emptyTitle"),
          text: getLang() === "en" ? "Offers show on the site only while active and inside their dates." : "العرض بيظهر على الموقع وهو مفعّل وداخل تواريخه بس.",
          actionLabel: t("newOffer"), iconName: "tag",
          onAction: () => edit(null),
        }),
      }));
  };

  const toggle = (row, key) => {
    const input = h("input", { type: "checkbox", checked: Boolean(row[key]) });
    input.checked = Boolean(row[key]);
    const wrap = h("label", { class: "switch" }, input, h("span", { class: "switch__track", "aria-hidden": "true" }));
    input.addEventListener("change", async () => {
      input.disabled = true;
      try {
        await api.update("offers", row.id, { [key]: input.checked });
        row[key] = input.checked;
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

  function edit(row) {
    const values = row || { active: true, featured: false, sort: 0, price: "" };
    const fields = {
      ar: field({ label: t("arName"), name: "ar", value: values.ar || "", required: true }),
      en: field({ label: t("enName"), name: "en", value: values.en || "", required: true }),
      price: field({ label: `${t("price")} (EGP)`, name: "price", type: "number", value: values.price ?? "", required: true, min: 0, max: 100000, step: "0.01" }),
      peopleAr: field({ label: t("peopleAr"), name: "people_ar", value: values.people_ar || "" }),
      peopleEn: field({ label: t("peopleEn"), name: "people_en", value: values.people_en || "" }),
      starts: field({ label: t("starts"), name: "starts_at", type: "date", value: values.starts_at || "" }),
      ends: field({ label: t("ends"), name: "ends_at", type: "date", value: values.ends_at || "" }),
      sort: field({ label: t("sort"), name: "sort", type: "number", value: values.sort ?? 0, min: 0, max: 9999 }),
      descAr: field({ label: t("arDesc"), name: "desc_ar", type: "textarea", value: values.desc_ar || "", wide: true }),
      descEn: field({ label: t("enDesc"), name: "desc_en", type: "textarea", value: values.desc_en || "", wide: true }),
      itemsAr: field({ label: t("itemsAr"), name: "items_ar", type: "textarea", value: (values.items_ar || []).join("\n"), wide: true }),
      itemsEn: field({ label: t("itemsEn"), name: "items_en", type: "textarea", value: (values.items_en || []).join("\n"), wide: true }),
    };
    const photo = imageField({ value: values.image || "", library });
    const active = switchField({ label: t("active"), name: "active", checked: values.active !== false });
    const featured = switchField({ label: t("featured"), name: "featured", checked: Boolean(values.featured) });

    const body = h("div", { class: "form-section" },
      h("div", { class: "form-grid" }, fields.ar.wrapper, fields.en.wrapper, fields.price.wrapper, fields.peopleAr.wrapper, fields.peopleEn.wrapper, fields.sort.wrapper, fields.starts.wrapper, fields.ends.wrapper),
      h("div", { class: "form-grid" }, fields.descAr.wrapper, fields.descEn.wrapper, fields.itemsAr.wrapper, fields.itemsEn.wrapper),
      h("div", { class: "divider" }),
      h("div", { class: "row", style: { gap: "18px" } }, active.wrapper, featured.wrapper),
      photo.wrapper,
    );

    const submit = h("button", { class: "btn btn--primary", type: "button", onclick: () => save() }, icon("check"), h("span", {}, t("save")));
    const layer = formModal({
      title: row ? t("editOffer") : t("newOffer"),
      body: h("form", { onsubmit: (event) => { event.preventDefault(); save(); } }, body),
      footer: (close) => [h("button", { class: "btn btn--ghost", type: "button", onclick: close }, t("cancel")), submit],
      wide: true,
    });

    async function save() {
      Object.values(fields).forEach((item) => item.clearError());
      let invalid = false;
      if (!fields.ar.value.trim()) { fields.ar.setError(t("requiredField")); invalid = true; }
      if (!fields.en.value.trim()) { fields.en.setError(t("requiredField")); invalid = true; }
      const price = Number(fields.price.value);
      if (fields.price.value === "" || !Number.isFinite(price) || price < 0) { fields.price.setError(t("invalidNumber")); invalid = true; }
      if (fields.starts.value && fields.ends.value && fields.ends.value < fields.starts.value) {
        fields.ends.setError(getLang() === "en" ? "The end date is before the start date." : "تاريخ النهاية قبل البداية.");
        invalid = true;
      }
      if (invalid) return;
      const data = readForm(body);
      const payload = {
        ar: data.ar.trim(), en: data.en.trim(), price: Number(data.price),
        people_ar: data.people_ar || "", people_en: data.people_en || "",
        desc_ar: data.desc_ar || "", desc_en: data.desc_en || "",
        items_ar: (data.items_ar || "").split("\n").map((line) => line.trim()).filter(Boolean),
        items_en: (data.items_en || "").split("\n").map((line) => line.trim()).filter(Boolean),
        starts_at: data.starts_at || null, ends_at: data.ends_at || null,
        image: photo.value || "", active: active.value, featured: featured.value,
        sort: Number(data.sort) || 0,
      };
      busy(submit, true, t("saving"));
      try {
        if (row) await api.update("offers", row.id, payload);
        else await api.create("offers", payload);
        toast(t("saved"), "ok");
        layer.close();
        navigate("offers");
      } catch (error) {
        toast(error.message || t("failed"), "bad", 6000);
        busy(submit, false, t("saving"));
      }
    }
  }

  async function remove(row, button) {
    const done = await confirmDelete({ title: t("deleteOffer"), name: row.ar || row.en, button, onConfirm: () => api.remove("offers", row.id) });
    if (done) navigate("offers");
  }

  paint();

  return h("div", { class: "stack" },
    pageHead({
      title: t("offers"),
      sub: getLang() === "en" ? "Deals shown on the site while active and inside their dates." : "العروض اللي بتظهر على الموقع وهي مفعّلة وداخل تواريخها.",
      actions: [h("button", { class: "btn btn--primary", type: "button", onclick: () => edit(null) }, icon("plus"), h("span", {}, t("newOffer")))],
    }),
    host,
  );
}
