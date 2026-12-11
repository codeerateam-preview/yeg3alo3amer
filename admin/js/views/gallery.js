/* ==========================================================================
   views/gallery.js — the restaurant's photos. Drag several in at once, or add
   one with captions and alt text. Visible photos are what the site shows.
   ========================================================================== */

import { h, icon, field, readForm, toast, busy, emptyState, switchField } from "../ui.js?v=r12118300";
import { t, getLang } from "../i18n.js?v=r12118300";
import * as api from "../api.js?v=r12118300";
import { imageField, collectLibrary } from "../upload.js?v=r12118300";
import { pageHead, confirmDelete, formModal, sectionCard } from "./shared.js?v=r12118300";

export async function renderGallery({ navigate }) {
  const [photos, menu, offers, settings] = await Promise.all([
    api.list("gallery"),
    api.list("menu").catch(() => []),
    api.list("offers").catch(() => []),
    api.state.settings ? Promise.resolve(api.state.settings) : api.getSettings().catch(() => ({})),
  ]);
  const library = collectLibrary({ menu, offers, gallery: photos, logo: settings?.site?.logo || "" });
  const gridHost = h("div");
  const uploadNote = h("div", { class: "upload-note" });
  let uploading = 0;

  function paint() {
    gridHost.replaceChildren(
      photos.length
        ? h("div", { class: "cards-list", style: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", padding: "16px" } },
            ...photos.map((photo) => h("div", { class: "record" },
              h("div", { class: "image-preview", style: { borderRadius: "10px" } },
                h("img", { src: api.imageUrl(photo.image, { relative: true }), alt: photo.alt_ar || "", loading: "lazy", style: { maxHeight: "150px" } })),
              h("div", { class: "cell-main" },
                h("span", { class: "cell-title" }, photo.caption_ar || photo.caption_en || (getLang() === "en" ? "Untitled photo" : "صورة بدون تعليق")),
                h("span", { class: "cell-sub" }, `${t("sort")}: ${photo.sort ?? 0}`)),
              h("div", { class: "row row--tight" },
                photo.visible ? h("span", { class: "badge badge--ok" }, t("visible")) : h("span", { class: "badge badge--bad" }, t("hidden")),
                h("button", { class: "btn btn--sm", type: "button", onclick: () => toggleVisible(photo) }, icon(photo.visible ? "eye-off" : "eye"), h("span", {}, photo.visible ? t("hide") : t("show")))),
              h("div", { class: "record__actions" },
                h("button", { class: "btn btn--sm", type: "button", onclick: () => edit(photo) }, icon("edit"), h("span", {}, t("edit"))),
                h("button", { class: "btn btn--sm btn--danger", type: "button", onclick: (event) => remove(photo, event.currentTarget) }, icon("trash"), h("span", {}, t("del"))))))
          )
        : emptyState({
            title: t("emptyTitle"),
            text: getLang() === "en" ? "Drag photos into the box above, or add one with a caption." : "اسحب صور في الصندوق اللي فوق، أو أضف صورة بتعليق.",
            actionLabel: t("newImage"), iconName: "image",
            onAction: () => edit(null),
          }),
    );
  }

  async function toggleVisible(photo) {
    try {
      await api.update("gallery", photo.id, { visible: !photo.visible });
      photo.visible = !photo.visible;
      paint();
      toast(t("saved"), "ok", 1600);
    } catch (error) {
      toast(error.message || t("failed"), "bad");
    }
  }

  function edit(photo) {
    const values = photo || { visible: true, sort: photos.length };
    const fields = {
      captionAr: field({ label: t("captionAr"), name: "caption_ar", value: values.caption_ar || "" }),
      captionEn: field({ label: t("captionEn"), name: "caption_en", value: values.caption_en || "" }),
      altAr: field({ label: t("altAr"), name: "alt_ar", value: values.alt_ar || "" }),
      altEn: field({ label: t("altEn"), name: "alt_en", value: values.alt_en || "" }),
      sort: field({ label: t("sort"), name: "sort", type: "number", value: values.sort ?? 0, min: 0, max: 9999 }),
    };
    const photoField = imageField({ value: values.image || "", library, label: t("image") });
    const visible = switchField({ label: t("visible"), name: "visible", checked: values.visible !== false });
    const imageError = h("div", { class: "error", hidden: true });

    const body = h("div", { class: "form-section" },
      photoField.wrapper,
      imageError,
      h("div", { class: "form-grid" }, fields.captionAr.wrapper, fields.captionEn.wrapper, fields.altAr.wrapper, fields.altEn.wrapper, fields.sort.wrapper),
      visible.wrapper,
      h("p", { class: "tiny muted" }, getLang() === "en"
        ? "Alt text is what a screen reader announces, and what shows if the photo fails to load."
        : "النص البديل هو اللي قارئ الشاشة بيقراه، وبيظهر لو الصورة مش محمّلة."),
    );

    const submit = h("button", { class: "btn btn--primary", type: "button", onclick: () => save() }, icon("check"), h("span", {}, t("save")));
    const layer = formModal({
      title: photo ? t("editImage") : t("newImage"),
      body: h("form", { onsubmit: (event) => { event.preventDefault(); save(); } }, body),
      footer: (close) => [h("button", { class: "btn btn--ghost", type: "button", onclick: close }, t("cancel")), submit],
      wide: true,
    });

    async function save() {
      imageError.hidden = true;
      if (!photoField.value) {
        imageError.hidden = false;
        imageError.replaceChildren(icon("alert"), h("span", {}, getLang() === "en" ? "Choose a photo first." : "اختار صورة الأول."));
        return;
      }
      const data = readForm(body);
      const payload = {
        image: photoField.value,
        caption_ar: data.caption_ar || "", caption_en: data.caption_en || "",
        alt_ar: data.alt_ar || "", alt_en: data.alt_en || "",
        visible: visible.value, sort: Number(data.sort) || 0,
      };
      busy(submit, true, t("saving"));
      try {
        if (photo) await api.update("gallery", photo.id, payload);
        else await api.create("gallery", payload);
        toast(t("saved"), "ok");
        layer.close();
        navigate("gallery");
      } catch (error) {
        toast(error.message || t("failed"), "bad", 6000);
        busy(submit, false, t("saving"));
      }
    }
  }

  async function remove(photo, button) {
    const done = await confirmDelete({
      title: t("deleteImage"), name: photo.caption_ar || photo.caption_en || photo.image, button,
      onConfirm: () => api.remove("gallery", photo.id),
    });
    if (done) navigate("gallery");
  }

  /* Bulk drop: one row per photo, captions filled in later. */
  const bulkInput = h("input", {
    type: "file", accept: "image/png,image/jpeg,image/webp", multiple: true,
    onchange: (event) => { uploadFiles([...event.target.files]); event.target.value = ""; },
  });
  const dropzone = h("label", {
    class: "dropzone",
    ondrop: (event) => { event.preventDefault(); dropzone.classList.remove("is-dragging"); uploadFiles([...event.dataTransfer.files]); },
    ondragover: (event) => { event.preventDefault(); dropzone.classList.add("is-dragging"); },
    ondragleave: () => dropzone.classList.remove("is-dragging"),
  },
    h("div", { class: "dropzone__icon" }, icon("upload")),
    h("strong", {}, t("upload")),
    h("small", {}, t("uploadHint")),
    bulkInput,
  );

  async function uploadFiles(files) {
    if (!files.length) return;
    let done = 0;
    for (const file of files) {
      uploading += 1;
      uploadNote.textContent = `${t("uploading")} ${done + 1}/${files.length}`;
      try {
        const { path } = await api.uploadImage(file);
        await api.create("gallery", { image: path, visible: true, sort: photos.length + done });
        done += 1;
      } catch (error) {
        toast(`${file.name}: ${error.message}`, "bad", 6000);
      } finally {
        uploading -= 1;
      }
    }
    uploadNote.textContent = "";
    if (done) { toast(t("saved"), "ok"); navigate("gallery"); }
  }

  paint();

  return h("div", { class: "stack" },
    pageHead({
      title: t("gallery"),
      sub: getLang() === "en" ? "Photos of the restaurant, the dishes and the room." : "صور المطعم والأكل والمكان.",
      actions: [h("button", { class: "btn btn--primary", type: "button", onclick: () => edit(null) }, icon("plus"), h("span", {}, t("newImage")))],
    }),
    sectionCard({ title: t("upload"), icon: "upload", body: h("div", { style: { display: "grid", gap: "10px" } }, dropzone, uploadNote) }),
    h("div", { class: "card" }, gridHost),
  );
}
