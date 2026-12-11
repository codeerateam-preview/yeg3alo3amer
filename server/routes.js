/* ==========================================================================
   Routes — public read API, order/reservation intake, auth, admin CRUD.
   ========================================================================== */

import {
  db, createSession, sessionUser, cookieFor, ok, bad, send, readJson,
  originAllowed, cors, str, num, bool, isoDate, isoTime, phoneOk, SESSION_HOURS,
} from "./core.js";
import { readSettings, writeSettings, audit, nowIso, newId, hashPassword as passwordHash, verifyPassword as verifyPasswordLocal } from "./db.js";
import { randomBytes } from "node:crypto";

/* ---------- public payload ---------- */

function publicSite() {
  const settings = readSettings(db);
  const categories = db.prepare("SELECT id, ar, en, sort FROM categories WHERE hidden = 0 ORDER BY sort, id").all();
  const menu = db.prepare(
    "SELECT id, category_id, price, ar, en, desc_ar, desc_en, image, available FROM menu_items WHERE hidden = 0 ORDER BY sort, id"
  ).all();
  const offers = db.prepare(
    "SELECT id, ar, en, people_ar, people_en, desc_ar, desc_en, items_ar, items_en, price, image, featured FROM offers WHERE active = 1 ORDER BY sort, id"
  ).all().map((o) => ({ ...o, items_ar: JSON.parse(o.items_ar || "[]"), items_en: JSON.parse(o.items_en || "[]") }));
  const reviews = db.prepare(
    "SELECT id, date, stars, name_ar, name_en, text_ar, text_en FROM reviews WHERE published = 1 ORDER BY date DESC, sort"
  ).all();
  const gallery = db.prepare(
    "SELECT id, image, caption_ar, caption_en, alt_ar, alt_en FROM gallery WHERE visible = 1 ORDER BY sort, id"
  ).all();
  return { settings, categories, menu, offers, reviews, gallery, generatedAt: nowIso() };
}

function orderTotals(items) {
  let total = 0;
  const clean = [];
  for (const raw of Array.isArray(items) ? items : []) {
    const qty = num(raw?.qty, 1, 99);
    const price = num(raw?.price, 0, 100000);
    const name = str(raw?.name, 120);
    if (!name || qty === null || price === null) continue;
    const line = Math.round(qty * price * 100) / 100;
    total += line;
    clean.push({ id: str(raw?.id, 60), name, qty, price, line, kind: raw?.kind === "offer" ? "offer" : "item" });
  }
  return { items: clean, total: Math.round(total * 100) / 100 };
}

/* ---------- auth ---------- */

function login(req, res, body) {
  const email = str(body.email, 160).toLowerCase();
  const password = String(body.password || "");
  const key = `${req.socket.remoteAddress || "?"}|${email}`;
  if (!email || !password) return bad(res, 400, "email and password are required");
  if (tooManyAttemptsLocal(key)) return bad(res, 429, "too many attempts, try again later");

  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
  const valid = user ? verifyPasswordLocal(password, user.password_hash) : false;
  if (!valid) {
    noteAttemptLocal(key, true);
    audit(db, email || "unknown", "auth.login.failed");
    return bad(res, 401, "wrong email or password");
  }
  noteAttemptLocal(key, false);
  const { token, expires } = createSession(user.id, req);
  audit(db, user.email, "auth.login");
  res.setHeader("set-cookie", cookieFor(token, SESSION_HOURS * 3600));
  return ok(res, { user: { id: user.id, email: user.email, role: user.role }, expiresAt: expires });
}

import { throttleCheck, throttleNote } from "./throttle.js";
const tooManyAttemptsLocal = (key) => throttleCheck(key);
const noteAttemptLocal = (key, failed) => throttleNote(key, failed);

/* ---------- admin tables ---------- */

const TABLES = {
  menu: {
    table: "menu_items",
    fields: ["id", "category_id", "price", "ar", "en", "desc_ar", "desc_en", "image", "available", "hidden", "sort"],
    validate: (b) => {
      const row = {
        category_id: str(b.category_id, 40), price: num(b.price, 0, 100000),
        ar: str(b.ar, 120), en: str(b.en, 120), desc_ar: str(b.desc_ar, 400), desc_en: str(b.desc_en, 400),
        image: str(b.image, 300), available: bool(b.available), hidden: bool(b.hidden), sort: num(b.sort, 0, 9999) ?? 0,
      };
      if (!row.category_id || !row.ar || !row.en) return { error: "category, Arabic name and English name are required" };
      if (row.price === null) return { error: "price must be a number" };
      if (!db.prepare("SELECT 1 FROM categories WHERE id = ?").get(row.category_id)) return { error: "unknown category" };
      return { row };
    },
  },
  offers: {
    table: "offers",
    fields: ["id", "ar", "en", "people_ar", "people_en", "desc_ar", "desc_en", "items_ar", "items_en", "price", "image", "featured", "active", "starts_at", "ends_at", "sort"],
    validate: (b) => {
      const row = {
        ar: str(b.ar, 120), en: str(b.en, 120), people_ar: str(b.people_ar, 40), people_en: str(b.people_en, 40),
        desc_ar: str(b.desc_ar, 400), desc_en: str(b.desc_en, 400),
        items_ar: JSON.stringify((Array.isArray(b.items_ar) ? b.items_ar : []).map((x) => str(x, 60)).slice(0, 12)),
        items_en: JSON.stringify((Array.isArray(b.items_en) ? b.items_en : []).map((x) => str(x, 60)).slice(0, 12)),
        price: num(b.price, 0, 100000), image: str(b.image, 300), featured: bool(b.featured), active: bool(b.active),
        starts_at: b.starts_at ? isoDate(b.starts_at) : null, ends_at: b.ends_at ? isoDate(b.ends_at) : null,
        sort: num(b.sort, 0, 9999) ?? 0,
      };
      if (!row.ar || !row.en) return { error: "Arabic and English names are required" };
      if (row.price === null) return { error: "price must be a number" };
      return { row };
    },
  },
  reviews: {
    table: "reviews",
    fields: ["id", "date", "stars", "name_ar", "name_en", "text_ar", "text_en", "published", "sort"],
    validate: (b) => {
      const row = {
        date: isoDate(b.date) || nowIso().slice(0, 10), stars: num(b.stars, 1, 5),
        name_ar: str(b.name_ar, 80), name_en: str(b.name_en, 80),
        text_ar: str(b.text_ar, 1200), text_en: str(b.text_en, 1200),
        published: bool(b.published), sort: num(b.sort, 0, 9999) ?? 0,
      };
      if (row.stars === null) return { error: "stars must be 1-5" };
      if (!row.name_ar || !row.name_en || !row.text_ar || !row.text_en) return { error: "name and text are required in both languages" };
      return { row };
    },
  },
  gallery: {
    table: "gallery",
    fields: ["id", "image", "caption_ar", "caption_en", "alt_ar", "alt_en", "visible", "sort"],
    validate: (b) => {
      const row = {
        image: str(b.image, 300), caption_ar: str(b.caption_ar, 80), caption_en: str(b.caption_en, 80),
        alt_ar: str(b.alt_ar, 160), alt_en: str(b.alt_en, 160), visible: bool(b.visible), sort: num(b.sort, 0, 9999) ?? 0,
      };
      if (!row.image) return { error: "image path is required" };
      return { row };
    },
  },
  categories: {
    table: "categories",
    fields: ["id", "ar", "en", "sort", "hidden"],
    validate: (b) => {
      const row = { ar: str(b.ar, 80), en: str(b.en, 80), sort: num(b.sort, 0, 9999) ?? 0, hidden: bool(b.hidden) };
      if (!row.ar || !row.en) return { error: "Arabic and English names are required" };
      return { row };
    },
  },
};

function slugId(prefix) {
  return `${prefix}_${randomBytes(5).toString("hex")}`;
}

export async function handleApi(req, res, url) {
  const path = url.pathname;
  const method = req.method;
  cors(req, res);
  if (method === "OPTIONS") return send(res, 204, "");

  /* ---------- public ---------- */
  if (path === "/api/public/site" && method === "GET") return ok(res, publicSite());

  if (path === "/api/public/orders" && method === "POST") {
    const body = await readJson(req).catch(() => null);
    if (!body) return bad(res, 400, "invalid json");
    const { items, total } = orderTotals(body.items);
    if (!items.length) return bad(res, 400, "an order needs at least one item");
    const id = newId("ord");
    db.prepare("INSERT INTO orders (id, created_at, mode, customer_name, phone, items, total, note, status, channel) VALUES (?,?,?,?,?,?,?,?,?,?)")
      .run(id, nowIso(), str(body.mode, 20) || "order", str(body.name, 80), str(body.phone, 30), JSON.stringify(items), total, str(body.note, 500), "new", "whatsapp");
    return ok(res, { id, total, status: "new", note: "The restaurant has not confirmed this order yet." });
  }

  if (path === "/api/public/reservations" && method === "POST") {
    const body = await readJson(req).catch(() => null);
    if (!body) return bad(res, 400, "invalid json");
    const name = str(body.name, 80), phone = str(body.phone, 30);
    const people = num(body.people, 1, 40), date = isoDate(body.date), time = isoTime(body.time);
    if (!name || !phoneOk(phone)) return bad(res, 400, "name and a valid phone number are required");
    if (people === null) return bad(res, 400, "party size must be 1-40");
    if (!date || !time) return bad(res, 400, "a valid date and time are required");
    const id = newId("res");
    db.prepare("INSERT INTO reservations (id, created_at, name, phone, people, date, time, note, status) VALUES (?,?,?,?,?,?,?,?,?)")
      .run(id, nowIso(), name, phone, people, date, time, str(body.note, 500), "pending");
    return ok(res, { id, status: "pending", note: "The restaurant has not confirmed this booking yet." });
  }

  /* ---------- auth ---------- */
  if (path === "/api/auth/login" && method === "POST") {
    if (!originAllowed(req)) return bad(res, 403, "origin not allowed");
    const body = await readJson(req).catch(() => null);
    return login(req, res, body || {});
  }

  if (path === "/api/auth/logout" && method === "POST") {
    const token = (req.headers.cookie || "").match(/y3a_session=([^;]+)/)?.[1];
    if (token) db.prepare("DELETE FROM sessions WHERE token = ?").run(decodeURIComponent(token));
    res.setHeader("set-cookie", cookieFor("", 0));
    return ok(res, { signedOut: true });
  }

  if (path === "/api/auth/me" && method === "GET") {
    const user = sessionUser(req);
    if (!user) return bad(res, 401, "not signed in");
    return ok(res, { user: { id: user.id, email: user.email, role: user.role } });
  }

  /* ---------- everything below needs a session ---------- */
  if (!path.startsWith("/api/admin")) return bad(res, 404, "not found");

  const user = sessionUser(req);
  if (!user) return bad(res, 401, "sign in first");
  if (user.role !== "admin") return bad(res, 403, "admin only");
  if (method !== "GET" && !originAllowed(req)) return bad(res, 403, "origin not allowed");

  const actor = user.email;

  if (path === "/api/admin/overview" && method === "GET") {
    const count = (sql, ...args) => db.prepare(sql).get(...args).n;
    const published = db.prepare("SELECT COUNT(*) AS n, AVG(stars) AS avg FROM reviews WHERE published = 1").get();
    return ok(res, {
      counts: {
        menu: count("SELECT COUNT(*) AS n FROM menu_items"),
        offers: count("SELECT COUNT(*) AS n FROM offers WHERE active = 1"),
        reviews: count("SELECT COUNT(*) AS n FROM reviews"),
        reviewsPublished: published.n,
        ratingAverage: published.avg ? Math.round(published.avg * 10) / 10 : null,
        orders: count("SELECT COUNT(*) AS n FROM orders"),
        ordersNew: count("SELECT COUNT(*) AS n FROM orders WHERE status = 'new'"),
        reservations: count("SELECT COUNT(*) AS n FROM reservations"),
        reservationsPending: count("SELECT COUNT(*) AS n FROM reservations WHERE status = 'pending'"),
        gallery: count("SELECT COUNT(*) AS n FROM gallery"),
      },
      settings: readSettings(db),
      recentOrders: db.prepare("SELECT id, created_at, total, status, items FROM orders ORDER BY created_at DESC LIMIT 5").all(),
      recentReservations: db.prepare("SELECT id, created_at, name, people, date, time, status FROM reservations ORDER BY created_at DESC LIMIT 5").all(),
      recentAudit: db.prepare("SELECT ts, actor, action, detail FROM audit ORDER BY id DESC LIMIT 8").all(),
      generatedAt: nowIso(),
    });
  }

  if (path === "/api/admin/settings" && method === "GET") return ok(res, { settings: readSettings(db) });

  if (path === "/api/admin/settings" && method === "PUT") {
    const body = await readJson(req).catch(() => null);
    if (!body || typeof body !== "object") return bad(res, 400, "invalid json");
    if (body.ordering?.mode && !["order", "reserve", "both"].includes(body.ordering.mode)) return bad(res, 400, "mode must be order, reserve or both");
    writeSettings(db, body, actor);
    return ok(res, { settings: readSettings(db) });
  }

  /* generic collection routes: /api/admin/<kind> and /api/admin/<kind>/<id> */
  const m = path.match(/^\/api\/admin\/(menu|offers|reviews|gallery|categories)(?:\/([\w-]+))?$/);
  if (m) {
    const def = TABLES[m[1]];
    const id = m[2];
    if (method === "GET" && !id) {
      return ok(res, { rows: db.prepare(`SELECT * FROM ${def.table} ORDER BY sort, id`).all() });
    }
    if (method === "POST" && !id) {
      const body = await readJson(req).catch(() => null);
      const result = def.validate(body || {});
      if (result.error) return bad(res, 400, result.error);
      const row = { id: slugId(m[1].slice(0, 3)), ...result.row, updated_at: nowIso() };
      const cols = Object.keys(row);
      db.prepare(`INSERT INTO ${def.table} (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`).run(...cols.map((c) => row[c]));
      audit(db, actor, `${m[1]}.create`, row.id);
      return ok(res, { row: db.prepare(`SELECT * FROM ${def.table} WHERE id = ?`).get(row.id) });
    }
    if ((method === "PUT" || method === "PATCH") && id) {
      const existing = db.prepare(`SELECT * FROM ${def.table} WHERE id = ?`).get(id);
      if (!existing) return bad(res, 404, "not found");
      const body = await readJson(req).catch(() => null);
      const merged = { ...existing, ...(body || {}) };
      if (typeof merged.items_ar === "string") merged.items_ar = JSON.parse(merged.items_ar || "[]");
      if (typeof merged.items_en === "string") merged.items_en = JSON.parse(merged.items_en || "[]");
      const result = def.validate(merged);
      if (result.error) return bad(res, 400, result.error);
      const cols = Object.keys(result.row);
      db.prepare(`UPDATE ${def.table} SET ${cols.map((c) => `${c} = ?`).join(", ")}, updated_at = ? WHERE id = ?`)
        .run(...cols.map((c) => result.row[c]), nowIso(), id);
      audit(db, actor, `${m[1]}.update`, id);
      return ok(res, { row: db.prepare(`SELECT * FROM ${def.table} WHERE id = ?`).get(id) });
    }
    if (method === "DELETE" && id) {
      const info = db.prepare(`DELETE FROM ${def.table} WHERE id = ?`).run(id);
      audit(db, actor, `${m[1]}.delete`, id);
      return ok(res, { deleted: info.changes });
    }
    return bad(res, 405, "method not allowed");
  }

  /* orders */
  if (path === "/api/admin/orders" && method === "GET") {
    return ok(res, { rows: db.prepare("SELECT * FROM orders ORDER BY created_at DESC LIMIT 200").all() });
  }
  const ord = path.match(/^\/api\/admin\/orders\/([\w-]+)$/);
  if (ord) {
    if (method === "PATCH") {
      const body = await readJson(req).catch(() => ({}));
      const status = ["new", "confirmed", "preparing", "done", "cancelled"].includes(body.status) ? body.status : null;
      if (!status) return bad(res, 400, "unknown status");
      db.prepare("UPDATE orders SET status = ? WHERE id = ?").run(status, ord[1]);
      audit(db, actor, "order.status", `${ord[1]} -> ${status}`);
      return ok(res, { updated: true });
    }
    if (method === "DELETE") {
      db.prepare("DELETE FROM orders WHERE id = ?").run(ord[1]);
      audit(db, actor, "order.delete", ord[1]);
      return ok(res, { deleted: true });
    }
  }

  /* reservations */
  if (path === "/api/admin/reservations" && method === "GET") {
    return ok(res, { rows: db.prepare("SELECT * FROM reservations ORDER BY created_at DESC LIMIT 200").all() });
  }
  const rsv = path.match(/^\/api\/admin\/reservations\/([\w-]+)$/);
  if (rsv) {
    if (method === "PATCH") {
      const body = await readJson(req).catch(() => ({}));
      const status = ["pending", "confirmed", "seated", "cancelled"].includes(body.status) ? body.status : null;
      if (!status) return bad(res, 400, "unknown status");
      db.prepare("UPDATE reservations SET status = ? WHERE id = ?").run(status, rsv[1]);
      audit(db, actor, "reservation.status", `${rsv[1]} -> ${status}`);
      return ok(res, { updated: true });
    }
    if (method === "DELETE") {
      db.prepare("DELETE FROM reservations WHERE id = ?").run(rsv[1]);
      audit(db, actor, "reservation.delete", rsv[1]);
      return ok(res, { deleted: true });
    }
  }

  /* backup + password */
  if (path === "/api/admin/backup" && method === "GET") {
    const dump = {
      exportedAt: nowIso(),
      settings: readSettings(db),
      categories: db.prepare("SELECT * FROM categories").all(),
      menu: db.prepare("SELECT * FROM menu_items").all(),
      offers: db.prepare("SELECT * FROM offers").all(),
      reviews: db.prepare("SELECT * FROM reviews").all(),
      gallery: db.prepare("SELECT * FROM gallery").all(),
      orders: db.prepare("SELECT * FROM orders").all(),
      reservations: db.prepare("SELECT * FROM reservations").all(),
    };
    audit(db, actor, "backup.export");
    return send(res, 200, JSON.stringify(dump, null, 2), { "content-type": "application/json; charset=utf-8", "content-disposition": `attachment; filename="y3a-backup-${nowIso().slice(0, 10)}.json"` });
  }

  if (path === "/api/admin/password" && method === "POST") {
    const body = await readJson(req).catch(() => ({}));
    const current = String(body.current || "");
    const next = String(body.next || "");
    const row = db.prepare("SELECT * FROM users WHERE id = ?").get(user.id);
    if (!verifyPasswordLocal(current, row.password_hash)) return bad(res, 400, "current password is wrong");
    if (next.length < 10) return bad(res, 400, "the new password needs at least 10 characters");
    db.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?").run(passwordHash(next), nowIso(), user.id);
    db.prepare("DELETE FROM sessions WHERE user_id = ? AND token != ?").run(user.id, parseToken(req));
    audit(db, actor, "auth.password.changed");
    return ok(res, { changed: true });
  }

  if (path === "/api/admin/upload" && method === "POST") {
    const body = await readJson(req, 8_000_000).catch(() => null);
    if (!body || typeof body.dataUrl !== "string") return bad(res, 400, "expected a dataUrl");
    const match = body.dataUrl.match(/^data:image\/(png|jpe?g|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) return bad(res, 400, "only png, jpeg or webp images are accepted");
    const ext = match[1] === "jpeg" ? "jpg" : match[1];
    const bytes = Buffer.from(match[2], "base64");
    if (bytes.length > 4_000_000) return bad(res, 400, "image is larger than 4 MB");
    const name = `up_${randomBytes(8).toString("hex")}.${ext}`;
    await mkdir(uploadDir(), { recursive: true });
    await writeFile(join(uploadDir(), name), bytes);
    audit(db, actor, "upload", name);
    return ok(res, { path: `/uploads/${name}` });
  }

  return bad(res, 404, "not found");
}

const parseToken = (req) => (req.headers.cookie || "").match(/y3a_session=([^;]+)/)?.[1] || "";

function uploadDir() {
  return join(process.env.UPLOAD_DIR || join(process.cwd(), "server", "uploads"));
}
