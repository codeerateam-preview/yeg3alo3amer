/* ==========================================================================
   views/settings.js — the restaurant's own settings, split into the sections an
   owner actually thinks in. Each section saves on its own and says so.
   ========================================================================== */

import { h, icon, field, toast, busy, emptyState } from "../ui.js?v=r12118300";
import { t, getLang } from "../i18n.js?v=r12118300";
import * as api from "../api.js?v=r12118300";
import { imageField } from "../upload.js?v=r12118300";
import { readHours, rangeLabel } from "../hours.js?v=r12118300";
import { pageHead, sectionCard } from "./shared.js?v=r12118300";

const TABS = [
  { id: "general", label: "settingsGeneral", icon: "settings" },
  { id: "contact", label: "settingsContact", icon: "phone" },
  { id: "hours", label: "settingsHours", icon: "clock" },
  { id: "language", label: "settingsLanguage", icon: "globe" },
  { id: "colors", label: "settingsColors", icon: "palette" },
  { id: "seo", label: "settingsSeo", icon: "search" },
  { id: "social", label: "settingsSocial", icon: "instagram" },
  { id: "system", label: "settingsSystem", icon: "shield" },
];

const ACCENTS = [
  { id: "gold", label: "accentGold", color: "#b68a52" },
  { id: "bronze", label: "accentBronze", color: "#8d5b3a" },
  { id: "olive", label: "accentOlive", color: "#6f7a4a" },
  { id: "wine", label: "accentWine", color: "#7d3b46" },
];

export async function renderSettings({ navigate }) {
  const stored = await api.getSettings();
  const draft = JSON.parse(JSON.stringify(stored || {}));
  draft.site = draft.site || {};
  draft.contact = draft.contact || {};
  draft.hours = readHours(draft);
  draft.ordering = draft.ordering || {};
  draft.seo = draft.seo || {};
  draft.appearance = draft.appearance || {};
  draft.language = draft.language || {};
  const original = JSON.stringify(draft);

  let active = "general";
  const panel = h("div");
  const tabsBar = h("div", { class: "tabs", role: "tablist" });

  const sliceOf = (id) => {
    if (id === "general") return ["site"];
    if (id === "contact") return ["contact"];
    if (id === "hours") return ["hours"];
    if (id === "language") return ["language"];
    if (id === "colors") return ["appearance"];
    if (id === "seo") return ["seo"];
    if (id === "social") return ["contact"];
    return [];
  };
  const dirtyFor = (id) => {
    const keys = sliceOf(id);
    if (!keys.length) return false;
    const now = JSON.stringify(Object.fromEntries(keys.map((key) => [key, draft[key]])));
    const before = JSON.stringify(Object.fromEntries(keys.map((key) => [key, JSON.parse(original)[key]])));
    return now !== before;
  };

  const bind = (object, key, { type = "text", ltr = false, rows = 0, options = null } = {}) => {
    let input;
    if (type === "textarea") {
      input = h("textarea", { dir: ltr ? "ltr" : null, rows: rows || 3 });
      input.value = object[key] ?? "";
      input.addEventListener("input", () => { object[key] = input.value; paintDirty(); });
    } else if (type === "select") {
      input = h("select", {}, ...options.map((option) => h("option", { value: option.value, selected: String(object[key]) === String(option.value) }, option.label)));
      input.value = object[key] ?? options[0]?.value ?? "";
      input.addEventListener("change", () => { object[key] = input.value; paintDirty(); });
    } else if (type === "checkbox") {
      input = h("input", { type: "checkbox" });
      input.checked = Boolean(object[key]);
      input.addEventListener("change", () => { object[key] = input.checked; paintDirty(); });
      return h("label", { class: "switch" }, input, h("span", { class: "switch__track", "aria-hidden": "true" }), h("span", {}, ""));
    } else {
      input = h("input", { type, dir: ltr ? "ltr" : null });
      input.value = object[key] ?? "";
      input.addEventListener("input", () => {
        object[key] = type === "number" ? Number(input.value) : input.value;
        paintDirty();
      });
    }
    return input;
  };

  const labelled = (label, control, hint) => h("div", { class: "field" },
    h("span", { class: "label" }, label), control, hint ? h("div", { class: "hint" }, hint) : null);

  const saveButton = h("button", { class: "btn btn--primary", type: "button" }, icon("check"), h("span", {}, t("save")));
  const dirtyNote = h("span", { class: "small muted" });

  function paintDirty() {
    const dirty = dirtyFor(active);
    saveButton.disabled = !dirty || active === "system";
    dirtyNote.textContent = dirty ? t("unsaved") : "";
  }

  saveButton.addEventListener("click", async () => {
    const keys = sliceOf(active);
    if (!keys.length) return;
    const patch = Object.fromEntries(keys.map((key) => [key, draft[key]]));
    busy(saveButton, true, t("saving"));
    try {
      const saved = await api.saveSettings(patch);
      Object.assign(draft, JSON.parse(JSON.stringify(saved || {})));
      toast(t("savedSection", { name: t(TABS.find((tab) => tab.id === active).label) }), "ok");
      dirtyNote.textContent = "";
      saveButton.disabled = true;
      saveButton.dataset.snapshot = JSON.stringify(draft);
    } catch (error) {
      toast(error.message || t("failed"), "bad", 6000);
    } finally {
      busy(saveButton, false, t("saving"));
      paintDirty();
    }
  });

  function renderPanel() {
    const body = h("div", { class: "form-section" });
    const site = draft.site;
    const contact = draft.contact;

    if (active === "general") {
      const logo = imageField({
        value: site.logo || "", label: t("logo"),
        library: [],
        onChange: (value) => { site.logo = value; paintDirty(); },
      });
      body.append(
        h("div", { class: "form-grid" },
          labelled(t("arName"), bind(site, "nameAr"), ""),
          labelled(t("enName"), bind(site, "nameEn")),
          labelled(t("taglineAr"), bind(site, "taglineAr")),
          labelled(t("taglineEn"), bind(site, "taglineEn")),
          labelled(t("addressAr"), bind(site, "addressAr")),
          labelled(t("addressEn"), bind(site, "addressEn")),
          labelled(t("copyrightAr"), bind(site, "copyrightAr")),
          labelled(t("copyrightEn"), bind(site, "copyrightEn")),
          labelled(t("arDesc"), bind(site, "descriptionAr", { type: "textarea" })),
          labelled(t("enDesc"), bind(site, "descriptionEn", { type: "textarea" })),
        ),
        logo.wrapper,
        h("p", { class: "tiny muted" }, t("logoHint")),
      );
    }

    if (active === "contact") {
      body.append(h("div", { class: "form-grid" },
        labelled(t("whatsapp"), bind(contact, "whatsapp", { ltr: true }), getLang() === "en" ? "Digits only, with the country code: 2010…" : "أرقام بس، ومعاها كود الدولة: 2010…"),
        labelled(t("phone"), bind(contact, "phone", { ltr: true })),
        labelled(t("phoneDisplay"), bind(contact, "phoneDisplay", { ltr: true })),
        labelled(t("email"), bind(contact, "email", { ltr: true, type: "email" })),
        labelled(t("mapsQuery"), bind(contact, "mapsQuery")),
      ));
    }

    if (active === "hours") {
      const preview = h("p", { class: "inline-note" }, icon("clock"), h("span", {}, ""));
      const refresh = () => {
        const hours = readHours(draft);
        preview.replaceChildren(icon("clock"), h("span", {},
          `${hours.weekdays.ar} ${rangeLabel(hours.weekdays, getLang())} · ${hours.friday.ar} ${rangeLabel(hours.friday, getLang())}`));
      };
      for (const key of ["weekdays", "friday"]) {
        const row = draft.hours[key];
        const timeInput = (fieldKey, label) => {
          const input = h("input", { type: "time", value: row[fieldKey] || "" });
          input.addEventListener("input", () => { row[fieldKey] = input.value; refresh(); paintDirty(); });
          return labelled(label, input);
        };
        body.append(sectionCard({
          title: key === "friday" ? t("friday") : t("weekdays"),
          icon: "clock",
          body: h("div", { class: "form-grid" },
            labelled(t("hoursLabelAr"), (() => { const input = h("input", { value: row.ar || "" }); input.addEventListener("input", () => { row.ar = input.value; refresh(); paintDirty(); }); return input; })()),
            labelled(t("hoursLabelEn"), (() => { const input = h("input", { value: row.en || "" }); input.addEventListener("input", () => { row.en = input.value; refresh(); paintDirty(); }); return input; })()),
            timeInput("open", t("open")),
            timeInput("close", t("close")),
          ),
        }));
      }
      refresh();
      body.append(preview, h("p", { class: "tiny muted" }, getLang() === "en"
        ? "A closing time earlier than the opening time means the kitchen closes after midnight."
        : "لو وقت الإغلاق قبل الفتح، معناه إن المطبخ بيقفل بعد نص الليل."));
    }

    if (active === "language") {
      const lang = draft.language;
      if (!lang.default) lang.default = "ar";
      if (lang.showSwitcher === undefined) lang.showSwitcher = true;
      const switcher = h("input", { type: "checkbox" });
      switcher.checked = Boolean(lang.showSwitcher);
      switcher.addEventListener("change", () => { lang.showSwitcher = switcher.checked; paintDirty(); });
      body.append(h("div", { class: "form-grid" },
        labelled(t("defaultLang"), bind(lang, "default", { type: "select", options: [{ value: "ar", label: "العربية" }, { value: "en", label: "English" }] })),
      ),
      h("label", { class: "switch" }, switcher, h("span", { class: "switch__track", "aria-hidden": "true" }), h("span", {}, t("showSwitcher"))),
      h("p", { class: "tiny muted" }, getLang() === "en"
        ? "The default language applies to a first visit; a visitor's own choice is remembered after that."
        : "اللغة الافتراضية بتتطبق على أول زيارة، وبعد كده بنحترم اختيار الزائر."));
    }

    if (active === "colors") {
      const appearance = draft.appearance;
      if (!appearance.defaultTheme) appearance.defaultTheme = "light";
      if (!appearance.accent) appearance.accent = "gold";
      const swatches = h("div", { class: "row", style: { gap: "10px" } },
        ...ACCENTS.map((accent) => {
          const button = h("button", {
            type: "button", class: "chip", "aria-pressed": String(appearance.accent === accent.id),
            onclick: () => {
              appearance.accent = accent.id;
              swatches.querySelectorAll("button").forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
              paintDirty();
            },
          }, h("span", { style: { width: "14px", height: "14px", borderRadius: "50%", background: accent.color, display: "inline-block" } }), t(accent.label));
          return button;
        }));
      body.append(
        labelled(t("defaultTheme"), bind(appearance, "defaultTheme", { type: "select", options: [{ value: "light", label: t("light") }, { value: "dark", label: t("dark") }] })),
        labelled(t("accent"), swatches),
        h("p", { class: "tiny muted" }, getLang() === "en"
          ? "The accent paints the site's buttons, prices and highlights. Text contrast stays readable in every choice."
          : "لون الهوية بيصبغ أزرار الموقع والأسعار والعناوين. التباين بيفضل مقروء في كل الاختيارات."),
      );
    }

    if (active === "seo") {
      body.append(h("div", { class: "form-grid" },
        labelled(t("seoTitleAr"), bind(draft.seo, "titleAr")),
        labelled(t("seoTitleEn"), bind(draft.seo, "titleEn")),
        labelled(t("seoDescAr"), bind(draft.seo, "descriptionAr", { type: "textarea" })),
        labelled(t("seoDescEn"), bind(draft.seo, "descriptionEn", { type: "textarea" })),
      ));
    }

    if (active === "social") {
      body.append(h("div", { class: "form-grid" },
        labelled(t("instagram"), bind(contact, "instagram", { ltr: true }), t("socialHint")),
        labelled(t("facebook"), bind(contact, "facebook", { ltr: true }), t("socialHint")),
        labelled(t("tiktok"), bind(contact, "tiktok", { ltr: true }), t("socialHint")),
      ), h("p", { class: "tiny muted" }, getLang() === "en"
        ? "An empty field keeps that network off the site's footer."
        : "أي خانة فاضية معناها إن الشبكة دي مش هتظهر في فوتر الموقع."));
    }

    if (active === "system") {
      const backupBtn = h("button", { class: "btn", type: "button" }, icon("download"), h("span", {}, t("downloadBackup")));
      backupBtn.addEventListener("click", async () => {
        busy(backupBtn, true, t("loading"));
        try { await api.downloadBackup(); toast(t("saved"), "ok"); }
        catch (error) { toast(error.message || t("failed"), "bad"); }
        finally { busy(backupBtn, false, t("loading")); }
      });

      const current = h("input", { type: "password", autocomplete: "current-password", dir: "ltr" });
      const next = h("input", { type: "password", autocomplete: "new-password", dir: "ltr" });
      const confirm = h("input", { type: "password", autocomplete: "new-password", dir: "ltr" });
      const pwNote = h("div", { class: "error", hidden: true });
      const pwBtn = h("button", { class: "btn btn--primary", type: "button" }, icon("key"), h("span", {}, t("changePassword")));
      pwBtn.addEventListener("click", async () => {
        pwNote.hidden = true;
        if (next.value.length < 8) { pwNote.hidden = false; pwNote.replaceChildren(icon("alert"), h("span", {}, t("passwordShort"))); return; }
        if (next.value !== confirm.value) { pwNote.hidden = false; pwNote.replaceChildren(icon("alert"), h("span", {}, t("passwordMismatch"))); return; }
        busy(pwBtn, true, t("saving"));
        try {
          await api.changePassword(current.value, next.value);
          toast(t("passwordChanged"), "ok");
          current.value = next.value = confirm.value = "";
        } catch (error) {
          pwNote.hidden = false;
          pwNote.replaceChildren(icon("alert"), h("span", {}, error.message || t("failed")));
        } finally {
          busy(pwBtn, false, t("saving"));
        }
      });

      body.append(
        sectionCard({ title: t("backup"), sub: t("backupHint"), icon: "database", body: h("div", { class: "row" }, backupBtn) }),
        sectionCard({
          title: t("changePassword"), icon: "key",
          body: h("div", { class: "form-grid" },
            labelled(t("currentPassword"), current),
            labelled(t("newPassword"), next),
            labelled(t("confirmPassword"), confirm),
            pwNote,
            h("div", { class: "row" }, pwBtn)),
        }),
        h("div", { class: "inline-note" }, icon("shield"), h("span", {}, getLang() === "en"
          ? "The dashboard never stores a password. Sign-in is checked by Supabase Auth, and every request is authorised by row level security on the database."
          : "اللوحة مش بتخزّن كلمة مرور. الدخول بيتحقق منه Supabase Auth، وكل طلب بيتأذن من RLS على قاعدة البيانات.")),
      );
    }

    panel.replaceChildren(body);
    paintDirty();
  }

  function paintTabs() {
    tabsBar.replaceChildren(...TABS.map((tab) => h("button", {
      type: "button", role: "tab", dataset: { tab: tab.id },
      "aria-selected": String(active === tab.id),
      onclick: () => { active = tab.id; paintTabs(); renderPanel(); },
    }, t(tab.label))));
  }

  paintTabs();
  renderPanel();

  return h("div", { class: "stack" },
    pageHead({
      title: t("settings"),
      sub: getLang() === "en" ? "The words, numbers and hours the public site reads. Each section saves on its own." : "الكلام والأرقام والمواعيد اللي الموقع بيقراها. كل قسم بيتحفظ لوحده.",
    }),
    tabsBar,
    h("div", { class: "card" },
      h("div", { class: "card__body" }, panel),
      h("div", { class: "card__foot" }, dirtyNote, h("span", { class: "spacer" }), saveButton)),
  );
}

/* -------------------------------------------------------------------------- */

export async function renderOrderingSettings({ navigate }) {
  const stored = await api.getSettings();
  const draft = JSON.parse(JSON.stringify(stored || {}));
  draft.ordering = draft.ordering || {};
  if (!draft.ordering.mode) draft.ordering.mode = "both";
  const saveBtn = h("button", { class: "btn btn--primary", type: "button" }, icon("check"), h("span", {}, t("save")));
  const note = h("span", { class: "small muted" });
  let snapshot = JSON.stringify(draft.ordering);
  const paintDirty = () => {
    const dirty = JSON.stringify(draft.ordering) !== snapshot;
    saveBtn.disabled = !dirty;
    note.textContent = dirty ? t("unsaved") : "";
  };

  const modeButtons = h("div", { class: "segmented", role: "group", "aria-label": t("mode") },
    ...[["order", t("modeOrder")], ["reserve", t("modeReserve")], ["both", t("modeBoth")]].map(([value, label]) => h("button", {
      type: "button", "aria-pressed": String(draft.ordering.mode === value),
      onclick: (event) => {
        draft.ordering.mode = value;
        modeButtons.querySelectorAll("button").forEach((item) => item.setAttribute("aria-pressed", String(item === event.currentTarget)));
        paintDirty();
      },
    }, label)));

  const recordOrders = h("input", { type: "checkbox" });
  recordOrders.checked = draft.ordering.recordOrders !== false;
  recordOrders.addEventListener("change", () => { draft.ordering.recordOrders = recordOrders.checked; paintDirty(); });

  const textArea = (key) => {
    const input = h("textarea", { rows: 3 });
    input.value = draft.ordering[key] ?? "";
    input.addEventListener("input", () => { draft.ordering[key] = input.value; paintDirty(); });
    return input;
  };
  const label = (text, control) => h("div", { class: "field" }, h("span", { class: "label" }, text), control);

  saveBtn.addEventListener("click", async () => {
    busy(saveBtn, true, t("saving"));
    try {
      const saved = await api.saveSettings({ ordering: draft.ordering });
      draft.ordering = JSON.parse(JSON.stringify(saved.ordering || draft.ordering));
      snapshot = JSON.stringify(draft.ordering);
      toast(t("saved"), "ok");
      paintDirty();
    } catch (error) {
      toast(error.message || t("failed"), "bad", 6000);
    } finally {
      busy(saveBtn, false, t("saving"));
    }
  });

  paintDirty();

  return h("div", { class: "stack" },
    pageHead({
      title: t("orderingSettings"),
      sub: getLang() === "en" ? "One mode switch, the order and booking messages, and whether orders are stored." : "مفتاح واحد للوضع، ورسائل الطلب والحجز، وتسجيل الطلبات من عدمه.",
    }),
    sectionCard({
      title: t("mode"), icon: "sliders",
      sub: getLang() === "en" ? "Applies to the whole site: dishes, offers and every button." : "بيتطبق على الموقع كله: الأصناف والعروض وكل الأزرار.",
      body: h("div", { class: "form-section" }, modeButtons,
        h("label", { class: "switch" }, recordOrders, h("span", { class: "switch__track", "aria-hidden": "true" }), h("span", {}, t("recordOrders"))),
        h("p", { class: "tiny muted" }, getLang() === "en"
          ? "With storage off, an order is still priced and sent to WhatsApp, but no row is written."
          : "لو التسجيل مقفول، الطلب بيتحسب ويتبعت على واتساب، بس مفيش صف بيتكتب في الداتابيز.")),
    }),
    sectionCard({
      title: t("settingsOrder"), icon: "receipt",
      body: h("div", { class: "form-grid" }, label(t("orderMsgAr"), textArea("orderMessageAr")), label(t("orderMsgEn"), textArea("orderMessageEn"))),
    }),
    sectionCard({
      title: t("settingsBooking"), icon: "calendar",
      body: h("div", { class: "form-grid" }, label(t("resMsgAr"), textArea("reservationMessageAr")), label(t("resMsgEn"), textArea("reservationMessageEn"))),
    }),
    h("div", { class: "card" }, h("div", { class: "card__foot", style: { borderTop: "0" } }, note, h("span", { class: "spacer" }), saveBtn)),
  );
}
