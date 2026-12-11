/* ==========================================================================
   upload.js — the photo field used by the menu, offers and gallery editors.
   Choose a file, drag one in, see it before saving, watch the upload, replace
   it, remove it, or reuse a photo that is already in the restaurant's library.
   The bytes go to Supabase Storage through api-client.js; this file owns the
   validation, the progress and the preview.
   ========================================================================== */

import { h, icon, clear, toast, openLayer } from "./ui.js?v=r12120400";
import { t } from "./i18n.js?v=r12120400";
import { uploadImage, validateImage, imageUrl, UPLOAD_LIMIT } from "./api.js?v=r12120400";

const MB = 1024 * 1024;

/**
 * @param {object} options
 * @param {string} options.value        stored value (site path or Storage URL)
 * @param {(value: string) => void} options.onChange
 * @param {Array<{value: string, label?: string}>} [options.library]
 * @param {string} [options.label]
 */
export function imageField({ value = "", onChange, library = [], label = null }) {
  let current = value || "";
  let previewUrl = "";
  let busyNow = false;

  const img = h("img", { alt: "" });
  const progressBar = h("div", { class: "progress__bar" });
  const progressWrap = h("div", { class: "progress", hidden: true }, progressBar);
  const status = h("div", { class: "upload-note" });
  const errorBox = h("div", { class: "error", hidden: true });
  const fileInput = h("input", {
    type: "file",
    accept: "image/png,image/jpeg,image/webp",
    "aria-label": t("upload"),
    onchange: (event) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (file) startUpload(file);
    },
  });

  const replaceBtn = h("button", { class: "btn btn--sm", type: "button" }, icon("upload"), h("span", {}, t("replace")));
  const removeBtn = h("button", { class: "btn btn--sm btn--danger", type: "button" }, icon("trash"), h("span", {}, t("remove")));
  const libraryBtn = h("button", { class: "btn btn--sm", type: "button" }, icon("image"), h("span", {}, t("library")));

  const bar = h("div", { class: "image-preview__bar" }, replaceBtn, libraryBtn, removeBtn, progressWrap, status);

  /* The preview carries its own controls: once a dish has a photo the owner
     must still be able to swap it, pick another from the library, or drop it
     without hunting for the original dropzone. Dropping a file on the preview
     replaces it, the same as the dropzone. */
  const previewWrap = h("div", {
    class: "image-preview",
    hidden: true,
    ondrop: (event) => {
      event.preventDefault();
      previewWrap.classList.remove("is-dragging");
      const file = event.dataTransfer?.files?.[0];
      if (file) startUpload(file);
    },
    ondragover: (event) => { event.preventDefault(); previewWrap.classList.add("is-dragging"); },
    ondragleave: () => previewWrap.classList.remove("is-dragging"),
  }, img, bar);

  const dropzone = h("label", {
    class: "dropzone",
    ondrop: (event) => {
      event.preventDefault();
      dropzone.classList.remove("is-dragging");
      const file = event.dataTransfer?.files?.[0];
      if (file) startUpload(file);
    },
    ondragover: (event) => { event.preventDefault(); dropzone.classList.add("is-dragging"); },
    ondragleave: () => dropzone.classList.remove("is-dragging"),
  },
    h("div", { class: "dropzone__icon" }, icon("upload")),
    h("strong", {}, t("upload")),
    h("small", {}, t("uploadHint")),
    fileInput,
  );

  const wrapper = h("div", { class: "image-field" }, label ? h("div", { class: "label" }, label) : null, dropzone, previewWrap, errorBox);

  function setError(message) {
    errorBox.hidden = !message;
    clear(errorBox);
    if (message) errorBox.append(icon("alert"), h("span", {}, message));
  }

  function paint() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = "";
    if (current) {
      img.src = imageUrl(current, { relative: true });
      previewWrap.hidden = false;
      dropzone.hidden = true;
      status.textContent = "";
    } else {
      img.removeAttribute("src");
      previewWrap.hidden = true;
      dropzone.hidden = false;
    }
    replaceBtn.hidden = !current;
    removeBtn.hidden = !current;
    libraryBtn.hidden = library.length === 0;
  }

  async function startUpload(file) {
    if (busyNow) return;
    setError("");
    const problem = validateImage(file);
    if (problem === "type") return setError(t("badType"));
    if (problem === "size") return setError(t("badSize"));

    busyNow = true;
    /* Local preview first: the owner sees the photo they picked before the
       network has anything to say about it. */
    previewUrl = URL.createObjectURL(file);
    img.src = previewUrl;
    previewWrap.hidden = false;
    dropzone.hidden = true;
    replaceBtn.hidden = true;
    removeBtn.hidden = true;
    libraryBtn.hidden = true;
    progressWrap.hidden = false;
    progressBar.style.width = "4%";
    status.textContent = `${t("uploading")} ${Math.round((file.size / MB) * 10) / 10} MB`;

    try {
      const { path } = await uploadImage(file, (ratio) => {
        progressBar.style.width = `${Math.max(4, Math.round(ratio * 100))}%`;
      });
      current = path;
      progressWrap.hidden = true;
      progressBar.style.width = "0";
      status.textContent = "";
      onChange?.(path);
      paint();
    } catch (error) {
      setError(`${t("uploadError")}: ${error.message}`);
      progressWrap.hidden = true;
      current = current || "";
      paint();
    } finally {
      busyNow = false;
    }
  }

  replaceBtn.addEventListener("click", () => fileInput.click());
  removeBtn.addEventListener("click", () => {
    current = "";
    onChange?.("");
    paint();
  });
  libraryBtn.addEventListener("click", () => openLibrary());

  function openLibrary() {
    const unique = [...new Map(library.filter((item) => item && item.value).map((item) => [item.value, item])).values()];
    const grid = h("div", { class: "image-grid" });
    const layer = openLayer(h("div", { class: "modal", role: "dialog", "aria-modal": "true" },
      h("div", { class: "modal__head" },
        h("div", {}, h("h2", {}, t("library")), h("p", {}, t("uploadHint"))),
        h("button", { class: "icon-btn", type: "button", "aria-label": t("close"), onclick: () => layer.close() }, icon("x")),
      ),
      h("div", { class: "modal__body" }, unique.length ? grid : h("p", { class: "muted" }, t("emptyTitle"))),
    ), { label: t("library") });

    for (const item of unique) {
      grid.append(h("button", {
        class: "image-option", type: "button",
        "aria-pressed": String(item.value === current),
        onclick: () => {
          current = item.value;
          onChange?.(item.value);
          paint();
          layer.close();
          toast(t("saved"), "ok", 1600);
        },
      },
        h("img", { src: imageUrl(item.value, { relative: true }), alt: item.label || "", loading: "lazy" }),
        h("span", {}, item.label || item.value.split("/").pop()),
      ));
    }
  }

  paint();
  return {
    wrapper,
    get value() { return current; },
    set value(next) { current = next || ""; paint(); },
    maxSize: UPLOAD_LIMIT,
  };
}

/** Every photo the restaurant already uses, for the picker. */
export function collectLibrary({ menu = [], offers = [], gallery = [], logo = "" } = {}) {
  const rows = [];
  const push = (value, label) => { if (value) rows.push({ value, label }); };
  push(logo, t("logo"));
  for (const item of gallery) push(item.image, item.caption_ar || item.caption_en || "");
  for (const item of offers) push(item.image, item.ar || item.en || "");
  for (const item of menu) push(item.image, item.ar || item.en || "");
  return rows;
}
