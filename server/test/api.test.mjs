/* API tests — spawn the real server against a throwaway database and drive it
   over HTTP, the same way the dashboard and the public site do. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PORT = 8123;
const BASE = `http://127.0.0.1:${PORT}`;
const dir = mkdtempSync(join(tmpdir(), "y3a-test-"));
let server;
let cookie = "";

const api = async (path, { method = "GET", body, headers = {}, useCookie = true } = {}) => {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      ...(body ? { "content-type": "application/json" } : {}),
      ...(useCookie && cookie ? { cookie } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* html or empty */ }
  return { status: res.status, json, text, setCookie: res.headers.get("set-cookie") };
};

const start = (dbFile) => new Promise((resolve, reject) => {
  const proc = spawn(process.execPath, ["server/index.js"], {
    cwd: new URL("../..", import.meta.url).pathname,
    env: { ...process.env, PORT: String(PORT), DB_FILE: dbFile, ADMIN_EMAIL: "admin@test.local", ADMIN_PASSWORD: "Test-pass-12345", ALLOWED_ORIGINS: "http://127.0.0.1:8123" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let out = "";
  proc.stdout.on("data", (d) => { out += d; if (out.includes("server on")) resolve(proc); });
  proc.stderr.on("data", (d) => { out += d; });
  proc.on("exit", (code) => reject(new Error(`server exited ${code}: ${out.slice(-400)}`)));
  setTimeout(() => reject(new Error("server did not start: " + out.slice(-400))), 15000);
});

const stop = (proc) => new Promise((resolve) => { proc.removeAllListeners("exit"); proc.on("exit", resolve); proc.kill("SIGTERM"); });

const dbFile = join(dir, "test.db");

before(async () => { server = await start(dbFile); });
after(async () => { if (server) await stop(server); rmSync(dir, { recursive: true, force: true }); });

test("public site returns the seeded content", async () => {
  const r = await api("/api/public/site");
  assert.equal(r.status, 200);
  assert.equal(r.json.menu.length, 13);
  assert.equal(r.json.offers.length, 3);
  assert.equal(r.json.reviews.length, 12);
  assert.equal(r.json.gallery.length, 6);
  assert.equal(r.json.settings.ordering.mode, "both");
  assert.equal(r.json.categories.length, 6);
});

test("admin endpoints refuse anonymous callers", async () => {
  for (const path of ["/api/admin/overview", "/api/admin/settings", "/api/admin/menu", "/api/admin/orders"]) {
    const r = await api(path);
    assert.equal(r.status, 401, path);
  }
});

test("wrong password is rejected and throttled after eight tries", async () => {
  /* A separate account so the lockout never touches the real admin session. */
  const first = await api("/api/auth/login", { method: "POST", body: { email: "ghost@test.local", password: "nope" } });
  assert.equal(first.status, 401);
  let last;
  for (let i = 0; i < 8; i += 1) {
    last = await api("/api/auth/login", { method: "POST", body: { email: "ghost@test.local", password: "nope" } });
  }
  assert.equal(last.status, 429);
});

test("login returns a session cookie", async () => {
  const r = await api("/api/auth/login", { method: "POST", body: { email: "admin@test.local", password: "Test-pass-12345" } });
  assert.equal(r.status, 200);
  assert.match(r.setCookie || "", /y3a_session=/);
  assert.match(r.setCookie || "", /HttpOnly/);
  cookie = (r.setCookie || "").split(";")[0];
  const me = await api("/api/auth/me");
  assert.equal(me.status, 200);
  assert.equal(me.json.user.email, "admin@test.local");
});

test("mutations from an unknown origin are refused", async () => {
  const r = await api("/api/admin/settings", { method: "PUT", body: { ordering: { mode: "order" } }, headers: { origin: "https://evil.example" } });
  assert.equal(r.status, 403);
});

test("overview reports real counts", async () => {
  const r = await api("/api/admin/overview");
  assert.equal(r.status, 200);
  assert.equal(r.json.counts.menu, 13);
  assert.equal(r.json.counts.reviewsPublished, 12);
  assert.equal(r.json.counts.ratingAverage, 4.5);
});

test("menu items can be created, edited and deleted, and the site follows", async () => {
  const created = await api("/api/admin/menu", { method: "POST", body: { category_id: "grills", price: 210, ar: "طبق تجربة", en: "Test plate", desc_ar: "وصف", desc_en: "desc", available: true } });
  assert.equal(created.status, 200);
  const id = created.json.row.id;
  let site = await api("/api/public/site");
  assert.ok(site.json.menu.some((m) => m.id === id));

  const updated = await api(`/api/admin/menu/${id}`, { method: "PUT", body: { price: 250 } });
  assert.equal(updated.status, 200);
  assert.equal(updated.json.row.price, 250);

  const hidden = await api(`/api/admin/menu/${id}`, { method: "PUT", body: { hidden: 1 } });
  assert.equal(hidden.status, 200);
  site = await api("/api/public/site");
  assert.ok(!site.json.menu.some((m) => m.id === id));

  const removed = await api(`/api/admin/menu/${id}`, { method: "DELETE" });
  assert.equal(removed.status, 200);
  site = await api("/api/public/site");
  assert.equal(site.json.menu.length, 13);
});

test("a bad menu payload is rejected", async () => {
  const r = await api("/api/admin/menu", { method: "POST", body: { category_id: "nope", price: "free", ar: "", en: "" } });
  assert.equal(r.status, 400);
});

test("the operating mode changes what the public site offers", async () => {
  const r = await api("/api/admin/settings", { method: "PUT", body: { ordering: { mode: "reserve" } } });
  assert.equal(r.status, 200);
  let site = await api("/api/public/site");
  assert.equal(site.json.settings.ordering.mode, "reserve");

  const bad = await api("/api/admin/settings", { method: "PUT", body: { ordering: { mode: "telepathy" } } });
  assert.equal(bad.status, 400);

  await api("/api/admin/settings", { method: "PUT", body: { ordering: { mode: "both" } } });
  site = await api("/api/public/site");
  assert.equal(site.json.settings.ordering.mode, "both");
});

test("contact details saved in the dashboard reach the public site", async () => {
  await api("/api/admin/settings", { method: "PUT", body: { contact: { whatsapp: "201000000000", phone: "+201000000000" } } });
  const site = await api("/api/public/site");
  assert.equal(site.json.settings.contact.whatsapp, "201000000000");
  await api("/api/admin/settings", { method: "PUT", body: { contact: { whatsapp: "201012345678", phone: "+201012345678" } } });
});

test("orders are recorded, listed and change status", async () => {
  const created = await api("/api/public/orders", { method: "POST", body: { mode: "order", name: "Hana", phone: "01000000000", items: [{ id: "dish_kofta", name: "ربع كفتة مشوية", qty: 2, price: 145, kind: "item" }, { id: "dish_rice", name: "أرز شرقي", qty: 1, price: 45 }] } });
  assert.equal(created.status, 200);
  assert.equal(created.json.total, 335);
  const list = await api("/api/admin/orders");
  assert.equal(list.status, 200);
  assert.ok(list.json.rows.some((o) => o.id === created.json.id));
  const patched = await api(`/api/admin/orders/${created.json.id}`, { method: "PATCH", body: { status: "confirmed" } });
  assert.equal(patched.status, 200);
  const after = await api("/api/admin/orders");
  assert.equal(after.json.rows.find((o) => o.id === created.json.id).status, "confirmed");
});

test("an order with no items is refused", async () => {
  const r = await api("/api/public/orders", { method: "POST", body: { items: [] } });
  assert.equal(r.status, 400);
});

test("reservations are validated, recorded and change status", async () => {
  const bad = await api("/api/public/reservations", { method: "POST", body: { name: "", phone: "x", people: 0, date: "nope", time: "99:99" } });
  assert.equal(bad.status, 400);
  const good = await api("/api/public/reservations", { method: "POST", body: { name: "Hana", phone: "01000000000", people: 4, date: "2026-12-20", time: "20:30", note: "by the window" } });
  assert.equal(good.status, 200);
  assert.equal(good.json.status, "pending");
  const list = await api("/api/admin/reservations");
  assert.ok(list.json.rows.some((r) => r.id === good.json.id));
  await api(`/api/admin/reservations/${good.json.id}`, { method: "PATCH", body: { status: "confirmed" } });
  const after = await api("/api/admin/reservations");
  assert.equal(after.json.rows.find((r) => r.id === good.json.id).status, "confirmed");
});

test("reviews only reach the site once published, and the average follows", async () => {
  const created = await api("/api/admin/reviews", { method: "POST", body: { date: "2026-12-01", stars: 3, name_ar: "تجربة", name_en: "Tester", text_ar: "نص", text_en: "text", published: false } });
  assert.equal(created.status, 200);
  const id = created.json.row.id;
  let site = await api("/api/public/site");
  assert.equal(site.json.reviews.length, 12);

  await api(`/api/admin/reviews/${id}`, { method: "PUT", body: { published: true } });
  site = await api("/api/public/site");
  assert.equal(site.json.reviews.length, 13);
  const overview = await api("/api/admin/overview");
  assert.equal(overview.json.counts.reviewsPublished, 13);

  await api(`/api/admin/reviews/${id}`, { method: "DELETE" });
  site = await api("/api/public/site");
  assert.equal(site.json.reviews.length, 12);
});

test("gallery and offers are manageable", async () => {
  const g = await api("/api/admin/gallery", { method: "POST", body: { image: "assets/img/hero.jpg", caption_ar: "صورة", caption_en: "Photo", visible: true } });
  assert.equal(g.status, 200);
  let site = await api("/api/public/site");
  assert.equal(site.json.gallery.length, 7);
  await api(`/api/admin/gallery/${g.json.row.id}`, { method: "DELETE" });

  const o = await api("/api/admin/offers", { method: "POST", body: { ar: "عرض", en: "Offer", price: 500, items_ar: ["أ", "ب"], items_en: ["a", "b"], active: true } });
  assert.equal(o.status, 200);
  site = await api("/api/public/site");
  assert.equal(site.json.offers.length, 4);
  await api(`/api/admin/offers/${o.json.row.id}`, { method: "DELETE" });
});

test("backup export contains every table", async () => {
  const r = await api("/api/admin/backup");
  assert.equal(r.status, 200);
  const dump = JSON.parse(r.text);
  for (const key of ["settings", "categories", "menu", "offers", "reviews", "gallery", "orders", "reservations"]) {
    assert.ok(key in dump, key);
  }
});

test("signing out ends the session", async () => {
  const out = await api("/api/auth/logout", { method: "POST" });
  assert.equal(out.status, 200);
  cookie = "";
  const after = await api("/api/admin/overview");
  assert.equal(after.status, 401);
});

test("data survives a server restart", async () => {
  const login = await api("/api/auth/login", { method: "POST", body: { email: "admin@test.local", password: "Test-pass-12345" } });
  cookie = (login.setCookie || "").split(";")[0];
  await api("/api/admin/menu", { method: "POST", body: { category_id: "desserts", price: 90, ar: "حلو جديد", en: "New dessert", available: true } });
  await stop(server);
  server = await start(dbFile);
  const site = await api("/api/public/site");
  assert.ok(site.json.menu.some((m) => m.en === "New dessert"));
});
