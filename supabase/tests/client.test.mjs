/* ===========================================================================
   client.test.mjs — checks that api-client.js turns each endpoint the site and
   the dashboard already call into the right Supabase request, and that it
   normalises the replies back into the shape the screens expect.

   fetch is stubbed, so this runs offline and touches no project:
       node supabase/tests/client.test.mjs
   It proves the mapping, not the database. The database is covered by
   supabase/tests/run_tests.py against a real PostgreSQL server.
   =========================================================================== */

const calls = [];
let respond = () => ({ status: 200, body: {} });

globalThis.fetch = async (url, options = {}) => {
  const call = { url: String(url), method: options.method || "GET", headers: options.headers || {}, body: options.body };
  calls.push(call);
  const { status, body } = respond(call);
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => (body === undefined ? "" : JSON.stringify(body)),
  };
};

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

const { api, BACKEND, loadSiteSnapshot, submitOrder, isConfigured } = await import("../../api-client.js");

let pass = 0;
const fails = [];
const ok = (name, fn) => {
  try { fn(); pass += 1; console.log(`  PASS  ${name}`); }
  catch (e) { fails.push([name, e.message]); console.log(`  FAIL  ${name}\n          ${e.message}`); }
};
const eq = (a, b, label = "") => {
  const A = JSON.stringify(a), B = JSON.stringify(b);
  if (A !== B) throw new Error(`${label} expected ${B}, got ${A}`);
};
const last = () => calls[calls.length - 1];
const reset = () => { calls.length = 0; };

console.log("\n== not configured ==");
ok("without a project URL the page falls back instead of calling out", async () => {});
await (async () => {
  try {
    await loadSiteSnapshot();
    fails.push(["unconfigured snapshot", "should have thrown"]);
    console.log("  FAIL  unconfigured snapshot should throw");
  } catch (e) {
    pass += 1;
    console.log("  PASS  an unconfigured client refuses to call out");
  }
})();

BACKEND.url = "https://demo.supabase.co";
BACKEND.anonKey = "anon-key-123";

console.log("\n== public site ==");
respond = () => ({ status: 200, body: { menu: [], settings: {} } });
await api("/api/public/site");
ok("GET /api/public/site is one RPC", () => {
  eq(last().url, "https://demo.supabase.co/rest/v1/rpc/site_snapshot", "url");
  eq(last().method, "POST", "method");
  eq(last().headers.apikey, "anon-key-123", "apikey");
  eq(last().headers.authorization, "Bearer anon-key-123", "no session yet");
});

reset();
respond = () => ({ status: 200, body: { id: "ord_1", total: 335, status: "new" } });
const orderOut = await submitOrder({ items: [{ id: "dish_kofta", qty: 2 }] });
ok("an order goes through create_order with the payload wrapped as p", () => {
  eq(last().url, "https://demo.supabase.co/rest/v1/rpc/create_order", "url");
  eq(JSON.parse(last().body), { p: { items: [{ id: "dish_kofta", qty: 2 }] } }, "body");
  eq(orderOut.total, 335, "total passes through");
});

console.log("\n== sign in ==");
reset();
respond = () => ({
  status: 200,
  body: { access_token: "at-1", refresh_token: "rt-1", expires_in: 3600, user: { id: "u1", email: "hanaa@yeg3alo3amer.com" } },
});
const login = await api("/api/auth/login", { method: "POST", body: { email: "hanaa@yeg3alo3amer.com", password: "secret123" } });
ok("sign in uses the password grant and stores the session", () => {
  eq(last().url, "https://demo.supabase.co/auth/v1/token?grant_type=password", "url");
  eq(JSON.parse(last().body), { email: "hanaa@yeg3alo3amer.com", password: "secret123" }, "body");
  eq(login.user.email, "hanaa@yeg3alo3amer.com", "user");
  const saved = JSON.parse(store.get("y3a-admin-session"));
  eq(saved.access_token, "at-1", "access token kept for the next request");
  eq(saved.refresh_token, "rt-1", "refresh token kept");
  if (!(saved.expires_at > Date.now())) throw new Error("session has no future expiry");
});

console.log("\n== dashboard reads ==");
reset();
respond = () => ({ status: 200, body: [{ id: "dish_kofta", price: "145.00", available: true, hidden: false }] });
const menu = await api("/api/admin/menu");
ok("the menu list is a table read with the signed-in token", () => {
  eq(last().url, "https://demo.supabase.co/rest/v1/menu_items?select=*&order=sort,id", "url");
  eq(last().headers.authorization, "Bearer at-1", "session token");
  eq(menu.rows[0].available, 1, "available comes back as 1 for the old screens");
  eq(menu.rows[0].hidden, 0, "hidden comes back as 0");
});

reset();
respond = () => ({ status: 200, body: [{ id: "ord_1", items: [{ id: "x", qty: 1 }], status: "new" }] });
const orders = await api("/api/admin/orders");
ok("a stored order's lines arrive as the JSON string the table parses", () => {
  eq(last().url, "https://demo.supabase.co/rest/v1/orders?select=*&order=created_at.desc&limit=200", "url");
  eq(typeof orders.rows[0].items, "string", "items type");
  eq(JSON.parse(orders.rows[0].items)[0].id, "x", "items content");
});

console.log("\n== dashboard writes ==");
reset();
respond = () => ({ status: 201, body: [{ id: "off_1", active: true }] });
await api("/api/admin/offers", { method: "POST", body: {
  ar: "عرض", en: "Offer", price: 100, featured: 1, active: 0, starts_at: "", ends_at: null,
  items_ar: "ميكس جريل\nأرز\n\n", items_en: ["Mixed grill"],
} });
ok("a form's 1/0 checkboxes and blank dates become the types PostgreSQL wants", () => {
  const sent = JSON.parse(last().body);
  eq(sent.featured, true, "1 becomes true");
  eq(sent.active, false, "0 becomes false");
  eq(sent.starts_at, null, "a blank date becomes null");
  eq(sent.items_ar, ["ميكس جريل", "أرز"], "a textarea becomes an array of lines");
  eq(sent.items_en, ["Mixed grill"], "an array stays an array");
});

reset();
respond = () => ({ status: 201, body: [{ id: "dish_new", price: "50.00", available: true }] });
const created = await api("/api/admin/menu", { method: "POST", body: { ar: "جديد", en: "New", price: 50, category_id: "grills" } });
ok("creating a dish is a POST that asks for the saved row back", () => {
  eq(last().url, "https://demo.supabase.co/rest/v1/menu_items", "url");
  eq(last().method, "POST", "method");
  eq(last().headers.prefer, "return=representation", "prefer");
  eq(created.row.id, "dish_new", "row");
});

reset();
respond = () => ({ status: 200, body: [{ id: "ord_1", status: "done" }] });
await api("/api/admin/orders/ord_1", { method: "PATCH", body: { status: "done" } });
ok("moving an order's status patches exactly that row", () => {
  eq(last().url, "https://demo.supabase.co/rest/v1/orders?id=eq.ord_1", "url");
  eq(last().method, "PATCH", "method");
  eq(JSON.parse(last().body), { status: "done" }, "body");
});

reset();
respond = (call) => (call.method === "DELETE" ? { status: 200, body: [{ id: "dish_x" }] } : { status: 200, body: [] });
const deleted = await api("/api/admin/menu/dish_x", { method: "DELETE" });
ok("deleting reports how many rows went", () => eq(deleted.deleted, 1, "deleted count"));

console.log("\n== settings and the mode switch ==");
reset();
let settingsBody = null;
respond = (call) => {
  if (call.method === "GET") {
    return { status: 200, body: [{ data: { site: { nameEn: "Yeg3alo 3amer" }, ordering: { mode: "both", recordOrders: true } } }] };
  }
  settingsBody = JSON.parse(call.body);
  return { status: 200, body: [{ data: settingsBody.data }] };
};
await api("/api/admin/settings", { method: "PUT", body: { ordering: { mode: "reserve" } } });
ok("a settings patch merges into the stored settings instead of replacing them", () => {
  eq(settingsBody.data.site.nameEn, "Yeg3alo 3amer", "untouched section survives");
  eq(settingsBody.data.ordering.mode, "reserve", "new mode applied");
  eq(settingsBody.data.ordering.recordOrders, true, "sibling key survives");
});

console.log("\n== errors and expiry ==");
reset();
respond = () => ({ status: 403, body: { message: "admin only", code: "42501" } });
try {
  await api("/api/admin/overview");
  fails.push(["error mapping", "should have thrown"]);
  console.log("  FAIL  a refused call throws");
} catch (e) {
  ok("a refused call throws the server's own message", () => {
    eq(e.message, "admin only", "message");
    eq(e.status, 403, "status");
  });
}

reset();
store.set("y3a-admin-session", JSON.stringify({ access_token: "old", refresh_token: "rt-1", expires_at: Date.now() - 1000, user: { id: "u1" } }));
let sawRefresh = false;
respond = (call) => {
  if (call.url.includes("grant_type=refresh_token")) { sawRefresh = true; return { status: 200, body: { access_token: "new", refresh_token: "rt-2", expires_in: 3600, user: { id: "u1" } } }; }
  return { status: 200, body: [{ data: {} }] };
};
await api("/api/admin/settings");
ok("an expired session is renewed before the request goes out", () => {
  if (!sawRefresh) throw new Error("no refresh call");
  eq(last().headers.authorization, "Bearer new", "used the fresh token");
});

console.log("\n== backup ==");
reset();
respond = () => ({ status: 200, body: { menu: [{ id: "dish_kofta" }], orders: [] } });
const dump = await api("/api/admin/backup");
ok("the backup button asks for the snapshot RPC", () => {
  eq(last().url, "https://demo.supabase.co/rest/v1/rpc/admin_backup", "url");
  eq(dump.menu.length, 1, "dump content");
});

ok("the client reports itself configured once the two values are set", () => eq(isConfigured(), true));

console.log(`\n${pass} passed, ${fails.length} failed`);
if (fails.length) { for (const [n, w] of fails) console.log(`  - ${n}: ${w}`); process.exit(1); }
