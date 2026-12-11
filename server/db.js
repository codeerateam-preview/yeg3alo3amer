/* ==========================================================================
   Database — SQLite through node:sqlite (no dependencies, no native build).
   One file on disk, real tables, real constraints, real transactions.
   Every write the dashboard makes lands here and is visible to every visitor.
   ========================================================================== */

import { DatabaseSync } from "node:sqlite";
import { scryptSync, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  ip TEXT,
  user_agent TEXT
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  ar TEXT NOT NULL,
  en TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS menu_items (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  price REAL NOT NULL,
  ar TEXT NOT NULL,
  en TEXT NOT NULL,
  desc_ar TEXT DEFAULT '',
  desc_en TEXT DEFAULT '',
  image TEXT DEFAULT '',
  available INTEGER NOT NULL DEFAULT 1,
  hidden INTEGER NOT NULL DEFAULT 0,
  sort INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS offers (
  id TEXT PRIMARY KEY,
  ar TEXT NOT NULL,
  en TEXT NOT NULL,
  people_ar TEXT DEFAULT '',
  people_en TEXT DEFAULT '',
  desc_ar TEXT DEFAULT '',
  desc_en TEXT DEFAULT '',
  items_ar TEXT NOT NULL DEFAULT '[]',
  items_en TEXT NOT NULL DEFAULT '[]',
  price REAL NOT NULL,
  image TEXT DEFAULT '',
  featured INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  starts_at TEXT,
  ends_at TEXT,
  sort INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  text_ar TEXT NOT NULL,
  text_en TEXT NOT NULL,
  published INTEGER NOT NULL DEFAULT 0,
  sort INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS gallery (
  id TEXT PRIMARY KEY,
  image TEXT NOT NULL,
  caption_ar TEXT DEFAULT '',
  caption_en TEXT DEFAULT '',
  alt_ar TEXT DEFAULT '',
  alt_en TEXT DEFAULT '',
  visible INTEGER NOT NULL DEFAULT 1,
  sort INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  mode TEXT NOT NULL,
  customer_name TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  items TEXT NOT NULL,
  total REAL NOT NULL DEFAULT 0,
  note TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new',
  channel TEXT NOT NULL DEFAULT 'whatsapp'
);

CREATE TABLE IF NOT EXISTS reservations (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  people INTEGER NOT NULL,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  note TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending'
);

CREATE TABLE IF NOT EXISTS audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  detail TEXT DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_menu_cat ON menu_items(category_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_res_created ON reservations(created_at);
`;

export const nowIso = () => new Date().toISOString();
export const newId = (prefix) => `${prefix}_${randomBytes(6).toString("hex")}`;

export function hashPassword(password, salt = randomBytes(16).toString("hex")) {
  const hash = scryptSync(String(password), salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password, stored) {
  try {
    const [scheme, salt, hash] = String(stored).split("$");
    if (scheme !== "scrypt" || !salt || !hash) return false;
    const candidate = scryptSync(String(password), salt, 64);
    const expected = Buffer.from(hash, "hex");
    return candidate.length === expected.length && timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

export function openDb(file) {
  if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL");
  db.exec("PRAGMA foreign_keys = ON");
  db.exec(SCHEMA);
  return db;
}

/* ---------- settings helpers ---------- */

export const DEFAULT_SETTINGS = {
  site: {
    nameAr: "يجعلو عامر",
    nameEn: "Yeg3alo 3amer",
    taglineAr: "اللمة تحلى والأكل يعمر",
    taglineEn: "Good food, good company",
    descriptionAr: "مطعم شرقي ومشويات ومأكولات مصرية في شارع الهرم، الجيزة.",
    descriptionEn: "An oriental grill and Egyptian kitchen on Haram Street, Giza.",
    addressAr: "شارع الهرم، الجيزة، مصر",
    addressEn: "Haram Street, Giza, Egypt",
    copyrightAr: "© 2026 يجعلو عامر. جميع الحقوق محفوظة.",
    copyrightEn: "© 2026 Yeg3alo 3amer. All rights reserved.",
  },
  contact: {
    whatsapp: "201012345678",
    phone: "+201012345678",
    phoneDisplay: "01012345678",
    email: "info@yeg3alo3amer.com",
    mapsQuery: "شارع الهرم الجيزة",
    instagram: "",
    facebook: "",
    tiktok: "",
  },
  hours: {
    weekdays: { ar: "السبت – الخميس", en: "Saturday – Thursday", open: "12:00", close: "01:00" },
    friday: { ar: "الجمعة", en: "Friday", open: "14:00", close: "02:00" },
  },
  ordering: {
    /* order | reserve | both — one switch that every section follows. */
    mode: "both",
    orderMessageAr: "مرحبًا، أريد أن أطلب من مطعم يجعلو عامر:",
    orderMessageEn: "Hello, I would like to order from Yeg3alo 3amer:",
    reservationMessageAr: "مرحبًا، أريد حجز طاولة في مطعم يجعلو عامر.",
    reservationMessageEn: "Hello, I would like to book a table at Yeg3alo 3amer.",
    recordOrders: true,
  },
  seo: {
    titleAr: "يجعلو عامر | Yeg3alo 3amer — مطعم شرقي ومشويات في شارع الهرم",
    titleEn: "Yeg3alo 3amer — Oriental grills and Egyptian kitchen in Haram",
    descriptionAr: "مطعم شرقي ومشويات ومأكولات مصرية في شارع الهرم، الجيزة. شوف المنيو بالأسعار، العروض، المواعيد، واطلب على واتساب.",
    descriptionEn: "Oriental grills and Egyptian cooking on Haram Street, Giza. Menu with prices, offers, opening hours, and ordering on WhatsApp.",
  },
  appearance: { defaultTheme: "light" },
};

export function readSettings(db) {
  const out = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  for (const row of db.prepare("SELECT key, value FROM settings").all()) {
    try {
      out[row.key] = { ...(out[row.key] || {}), ...JSON.parse(row.value) };
    } catch {
      /* a malformed row never takes the site down */
    }
  }
  return out;
}

/* Her page copy never retypes a time: the labels are derived from the stored
   times, so editing 12:00 to 13:00 changes "12 ظهرًا" to "1 مساءً" everywhere. */
export function formatHourLabel(time, lang = "ar") {
  const [h, m] = String(time || "").split(":").map(Number);
  if (Number.isNaN(h)) return String(time || "");
  const mins = m ? `:${String(m).padStart(2, "0")}` : "";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  if (lang === "en") return `${h12}${mins} ${h < 12 ? "AM" : "PM"}`;
  const part = h === 12 ? "ظهرًا" : h > 12 ? "مساءً" : "صباحًا";
  return `${h12}${mins} ${part}`;
}

export function withHourLabels(hours) {
  if (!hours || typeof hours !== "object") return hours;
  const out = { ...hours };
  for (const key of ["weekdays", "friday"]) {
    const row = out[key];
    if (!row || typeof row !== "object") continue;
    out[key] = {
      ...row,
      openLabelAr: formatHourLabel(row.open, "ar"),
      closeLabelAr: formatHourLabel(row.close, "ar"),
      openLabelEn: formatHourLabel(row.open, "en"),
      closeLabelEn: formatHourLabel(row.close, "en"),
    };
  }
  return out;
}

export function writeSettings(db, patch, actor = "system") {
  const stamp = nowIso();
  const upsert = db.prepare(
    "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at"
  );
  for (const [key, value] of Object.entries(patch || {})) {
    if (!(key in DEFAULT_SETTINGS)) continue;
    const stored = key === "hours" ? withHourLabels(value) : value;
    upsert.run(key, JSON.stringify(stored), stamp);
    audit(db, actor, `settings.${key}`, "updated");
  }
}

export function audit(db, actor, action, detail = "") {
  db.prepare("INSERT INTO audit (ts, actor, action, detail) VALUES (?, ?, ?, ?)").run(nowIso(), actor, action, String(detail).slice(0, 500));
}
