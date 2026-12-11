/* ==========================================================================
   Yeg3alo 3amer — backend
   Plain Node (no dependencies): HTTP routing, SQLite storage, session auth,
   public read API, order and reservation intake, and the admin API the
   dashboard in /admin talks to.

   Security posture:
   - passwords: scrypt with a per-user salt, compared in constant time
   - sessions: random 32-byte tokens, stored hashed-free server side in the DB,
     sent as HttpOnly + SameSite=Lax cookies, expiring after 12 hours
   - every mutating admin call requires a session AND an Origin that matches
     the allowlist, which also blocks cross-site form posts
   - login is rate limited per IP and per account
   - all SQL is parameterised; all input is validated and length-capped
   ========================================================================== */

import { createServer } from "node:http";
import { readFile, stat, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import {
  openDb, hashPassword, verifyPassword, readSettings, writeSettings,
  audit, nowIso, newId, DEFAULT_SETTINGS,
} from "./db.js";

const ROOT = resolve(process.env.SITE_ROOT || fileURLToPath(new URL("..", import.meta.url)));
const PORT = Number(process.env.PORT || 8080);
const DB_FILE = process.env.DB_FILE || join(ROOT, "server", "data", "y3a.db");
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@yeg3alo3amer.com";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";
const SESSION_HOURS = 12;
const ORIGIN_ALLOW = (process.env.ALLOWED_ORIGINS || "http://localhost:8080,http://127.0.0.1:8080,https://codeerateam-preview.github.io")
  .split(",").map((s) => s.trim()).filter(Boolean);

const db = openDb(DB_FILE);

/* ---------- tiny HTTP helpers ---------- */

const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp",
  ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml",
  ".woff2": "font/woff2",
};

function send(res, status, body, headers = {}) {
  const isText = typeof body === "string";
  const payload = isText ? body : JSON.stringify(body);
  res.writeHead(status, {
    "content-type": isText ? "text/plain; charset=utf-8" : "application/json; charset=utf-8",
    "x-content-type-options": "nosniff",
    "referrer-policy": "same-origin",
    ...headers,
  });
  res.end(payload);
}

const ok = (res, data = {}) => send(res, 200, data);
const bad = (res, status, message) => send(res, status, { error: message });

async function readJson(req, limit = 2_000_000) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Error("payload too large");
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new Error("invalid json");
  }
}

function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function originAllowed(req) {
  const origin = req.headers.origin;
  if (!origin) return true; /* same-origin fetches from the served admin page */
  if (ORIGIN_ALLOW.includes(origin)) return true;
  /* The dashboard is served by this same server, so its own origin counts. */
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

function cors(req, res) {
  const origin = req.headers.origin;
  if (origin && ORIGIN_ALLOW.includes(origin)) {
    res.setHeader("access-control-allow-origin", origin);
    res.setHeader("access-control-allow-credentials", "true");
    res.setHeader("access-control-allow-headers", "content-type, x-requested-with");
    res.setHeader("access-control-allow-methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    res.setHeader("vary", "origin");
  }
}

/* ---------- validation ---------- */

const str = (v, max = 300) => String(v ?? "").trim().slice(0, max);
const num = (v, min = 0, max = 1_000_000) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};
const bool = (v) => (v === true || v === 1 || v === "1" || v === "true" ? 1 : 0);
const isoDate = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v) : null);
const isoTime = (v) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v)) ? String(v) : null);
const phoneOk = (v) => /^[+0-9 ()-]{6,20}$/.test(String(v));

/* ---------- sessions ---------- */

function createSession(userId, req) {
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_HOURS * 3600_000).toISOString();
  db.prepare("INSERT INTO sessions (token, user_id, created_at, expires_at, ip, user_agent) VALUES (?, ?, ?, ?, ?, ?)")
    .run(token, userId, nowIso(), expires, str(req.socket.remoteAddress, 60), str(req.headers["user-agent"], 200));
  return { token, expires };
}

function sessionUser(req) {
  const token = parseCookies(req).y3a_session;
  if (!token) return null;
  const row = db.prepare(
    "SELECT s.token, s.expires_at, u.id, u.email, u.role FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?"
  ).get(token);
  if (!row) return null;
  if (row.expires_at < nowIso()) {
    db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
    return null;
  }
  return row;
}

const cookieFor = (token, maxAgeSeconds) =>
  `y3a_session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAgeSeconds}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;

/* ---------- login throttle ---------- */

const attempts = new Map();
const ATTEMPT_WINDOW = 15 * 60_000;
const ATTEMPT_MAX = 8;

function throttleKey(req, email) {
  return `${req.socket.remoteAddress || "?"}|${email}`;
}

function tooManyAttempts(key) {
  const rec = attempts.get(key);
  if (!rec) return false;
  if (Date.now() - rec.first > ATTEMPT_WINDOW) {
    attempts.delete(key);
    return false;
  }
  return rec.count >= ATTEMPT_MAX;
}

function noteAttempt(key, failed) {
  const rec = attempts.get(key) || { first: Date.now(), count: 0 };
  if (failed) rec.count += 1;
  else attempts.delete(key);
  attempts.set(key, rec);
}

/* ---------- seed ---------- */

function seedIfEmpty() {
  const hasUser = db.prepare("SELECT COUNT(*) AS n FROM users").get().n > 0;
  if (!hasUser) {
    const password = ADMIN_PASSWORD || randomBytes(9).toString("base64url");
    db.prepare("INSERT INTO users (id, email, password_hash, role, created_at, updated_at) VALUES (?, ?, ?, 'admin', ?, ?)")
      .run(newId("usr"), ADMIN_EMAIL.toLowerCase(), hashPassword(password), nowIso(), nowIso());
    if (!ADMIN_PASSWORD) {
      console.log(`\n  Admin account created\n  email:    ${ADMIN_EMAIL}\n  password: ${password}\n  (shown once — change it after the first sign-in)\n`);
    }
  }
  if (db.prepare("SELECT COUNT(*) AS n FROM settings").get().n === 0) {
    writeSettings(db, DEFAULT_SETTINGS, "seed");
  }
  if (db.prepare("SELECT COUNT(*) AS n FROM categories").get().n === 0) {
    const cats = [
      ["grills", "المشويات", "Grills"], ["oriental", "الأكلات الشرقية", "Oriental dishes"],
      ["tagines", "الطواجن", "Tagines"], ["starters", "المقبلات", "Starters"],
      ["drinks", "المشروبات", "Drinks"], ["desserts", "الحلويات", "Desserts"],
    ];
    const ins = db.prepare("INSERT INTO categories (id, ar, en, sort) VALUES (?, ?, ?, ?)");
    cats.forEach((c, i) => ins.run(c[0], c[1], c[2], i));
  }
}

export { db, seedIfEmpty, createSession, sessionUser, cookieFor, ok, bad, send, readJson, originAllowed, cors, str, num, bool, isoDate, isoTime, phoneOk, PORT, ROOT, SESSION_HOURS };
