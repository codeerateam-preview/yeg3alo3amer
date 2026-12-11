/* ==========================================================================
   api-client.js — the bridge between the static site and Supabase.

   The page and the dashboard already speak one small REST vocabulary:
   /api/public/site, /api/admin/menu, /api/auth/login and so on. This file
   answers that same vocabulary by calling Supabase, so the screens keep
   working and there is no server of ours to deploy or babysit.

   It talks to PostgREST and GoTrue over plain fetch. No SDK, no build step,
   no CDN: the page stays a folder of files.

   >>> EDIT THESE TWO LINES after creating the project (see DEPLOY.md). <<<
   The anon key is public by design. Row level security, not secrecy, is what
   stops a visitor from writing anything. The service_role key must never
   appear in this file or anywhere else in the repo.
   ========================================================================== */

export const BACKEND = {
  url: "https://etzwszigqrizmlqrskaf.supabase.co",
  anonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV0endzemlncXJpem1scXJza2FmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5NDIyNDcsImV4cCI6MjExMjUxODI0N30.Arv4NyiAeFthwWceUloveFju2nrgwcwd0yfIyyirRms",
};

const SESSION_KEY = "y3a-admin-session";
const TABLES = {
  menu: "menu_items",
  offers: "offers",
  reviews: "reviews",
  gallery: "gallery",
  categories: "menu_categories",
};

/* ---------- session ---------- */

function readSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeSession(session) {
  if (!session) localStorage.removeItem(SESSION_KEY);
  else localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

const configured = () => Boolean(BACKEND.url && BACKEND.anonKey);

function headers(extra = {}, token) {
  return {
    apikey: BACKEND.anonKey,
    authorization: `Bearer ${token || BACKEND.anonKey}`,
    ...extra,
  };
}

async function parse(res) {
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = null; }
  if (!res.ok) {
    const message = body?.message || body?.error_description || body?.error
      || `request failed (${res.status})`;
    const error = new Error(message);
    error.status = res.status;
    error.code = body?.code;
    error.detail = body?.details;
    throw error;
  }
  return body;
}

/* ---------- auth (GoTrue) ---------- */

async function tokenRequest(grantType, payload) {
  const res = await fetch(`${BACKEND.url}/auth/v1/token?grant_type=${grantType}`, {
    method: "POST",
    headers: { "content-type": "application/json", apikey: BACKEND.anonKey },
    body: JSON.stringify(payload),
  });
  const body = await parse(res);
  const session = {
    access_token: body.access_token,
    refresh_token: body.refresh_token,
    // renew a minute early so a request never races the expiry
    expires_at: Date.now() + (Number(body.expires_in || 3600) - 60) * 1000,
    user: body.user,
  };
  writeSession(session);
  return session;
}

export async function signIn(email, password) {
  if (!configured()) throw new Error("The backend is not configured yet (see DEPLOY.md).");
  return tokenRequest("password", { email, password });
}

export async function signOut() {
  const session = readSession();
  writeSession(null);
  if (session?.access_token && configured()) {
    // best effort: the local session is already gone either way
    fetch(`${BACKEND.url}/auth/v1/logout`, { method: "POST", headers: headers({}, session.access_token) })
      .catch(() => {});
  }
  return { signedOut: true };
}

async function currentSession() {
  let session = readSession();
  if (!session?.access_token) return null;
  if (Date.now() < session.expires_at) return session;
  try {
    return await tokenRequest("refresh_token", { refresh_token: session.refresh_token });
  } catch {
    writeSession(null);
    return null;
  }
}

/** The signed-in admin, or null. Also the cheapest way to check a session. */
export async function currentUser() {
  const session = await currentSession();
  if (!session) return null;
  const res = await fetch(`${BACKEND.url}/auth/v1/user`, { headers: headers({}, session.access_token) });
  if (res.status === 401) { writeSession(null); return null; }
  return parse(res);
}

/* ---------- low level calls ---------- */

async function rpc(name, args = {}, { auth = false } = {}) {
  const session = auth ? await currentSession() : null;
  if (auth && !session) throw Object.assign(new Error("signed out"), { status: 401 });
  const res = await fetch(`${BACKEND.url}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: headers({ "content-type": "application/json" }, session?.access_token),
    body: JSON.stringify(args),
  });
  return parse(res);
}

async function rest(path, { method = "GET", body, auth = true, prefer } = {}) {
  const session = auth ? await currentSession() : null;
  if (auth && !session) throw Object.assign(new Error("signed out"), { status: 401 });
  const res = await fetch(`${BACKEND.url}/rest/v1/${path}`, {
    method,
    headers: headers({
      ...(body ? { "content-type": "application/json" } : {}),
      ...(prefer ? { prefer } : {}),
    }, session?.access_token),
    body: body ? JSON.stringify(body) : undefined,
  });
  return parse(res);
}

/* ---------- shape helpers ----------
   The dashboard was written against a server that sent booleans as 0/1 and a
   stored order's lines as a JSON string. The database stores the honest types;
   these two functions keep the old contract so no screen has to change. */

const FLAGS = ["available", "hidden", "published", "visible", "featured", "active"];

function legacyRow(row) {
  if (!row || typeof row !== "object") return row;
  const out = { ...row };
  for (const flag of FLAGS) {
    if (flag in out) out[flag] = out[flag] ? 1 : 0;
  }
  if (out.items && typeof out.items === "object") out.items = JSON.stringify(out.items);
  return out;
}

const legacyRows = (rows) => (Array.isArray(rows) ? rows.map(legacyRow) : rows);

/* The other direction: the forms send checkboxes as 1/0, and PostgreSQL wants a
   real boolean. An empty date field is "", and PostgreSQL wants NULL. */
function nativeBody(body) {
  if (!body || typeof body !== "object") return body;
  const out = { ...body };
  for (const flag of FLAGS) {
    if (flag in out) out[flag] = !(out[flag] === false || out[flag] === 0 || out[flag] === "0" || out[flag] === "");
  }
  for (const dateField of ["starts_at", "ends_at"]) {
    if (dateField in out && (out[dateField] === "" || out[dateField] === undefined)) out[dateField] = null;
  }
  for (const listField of ["items_ar", "items_en"]) {
    if (typeof out[listField] === "string") {
      out[listField] = out[listField].split("\n").map((line) => line.trim()).filter(Boolean);
    }
  }
  return out;
}

const q = (value) => encodeURIComponent(String(value));

/* ---------- the vocabulary the site and the dashboard already use ---------- */

export async function api(path, { method = "GET", body } = {}) {
  if (!configured()) throw new Error("The backend is not configured yet (see DEPLOY.md).");

  /* ----- public ----- */
  if (path === "/api/public/site") return rpc("site_snapshot");
  if (path === "/api/public/orders" && method === "POST") return rpc("create_order", { p: body || {} });
  if (path === "/api/public/reservations" && method === "POST") return rpc("create_reservation", { p: body || {} });

  /* ----- session ----- */
  if (path === "/api/auth/login") {
    const session = await signIn(body.email, body.password);
    return { user: { id: session.user.id, email: session.user.email, role: "admin" }, expiresAt: session.expires_at };
  }
  if (path === "/api/auth/logout") return signOut();
  if (path === "/api/auth/me") {
    const user = await currentUser();
    if (!user) throw Object.assign(new Error("not signed in"), { status: 401 });
    return { user: { id: user.id, email: user.email, role: "admin" } };
  }

  /* ----- dashboard ----- */
  if (path === "/api/admin/overview") {
    const data = await rpc("admin_overview", {}, { auth: true });
    data.recentOrders = legacyRows(data.recentOrders);
    data.recentReservations = legacyRows(data.recentReservations);
    return data;
  }

  if (path === "/api/admin/settings") {
    if (method === "GET") {
      const rows = await rest("site_settings?select=data&id=eq.true");
      return { settings: rows[0]?.data || {} };
    }
    const rows = await rest("site_settings?select=data&id=eq.true");
    const merged = deepMerge(rows[0]?.data || {}, body || {});
    const updated = await rest("site_settings?id=eq.true", {
      method: "PATCH", body: { data: merged }, prefer: "return=representation",
    });
    return { settings: updated[0]?.data || merged };
  }

  if (path === "/api/admin/backup") return rpc("admin_backup", {}, { auth: true });

  /* ----- change log (readable by an admin through row level security) ----- */
  if (path === "/api/admin/audit") {
    const limit = Math.min(Math.max(Number(body?.limit) || 100, 1), 500);
    const params = [`select=*`, `order=ts.desc`, `limit=${limit}`];
    if (body?.before) params.push(`ts=lt.${q(body.before)}`);
    if (body?.action) params.push(`action=eq.${q(body.action)}`);
    if (body?.id) params.push(`detail=like.${q(`${body.id}%`)}`);
    return { rows: await rest(`audit_log?${params.join("&")}`) };
  }

  if (path === "/api/admin/password" && method === "POST") {
    // Re-authenticate with the current password, then set the new one. The
    // password itself is only ever sent to Supabase Auth over TLS.
    await signIn((await currentUser()).email, body.current);
    const session = await currentSession();
    const res = await fetch(`${BACKEND.url}/auth/v1/user`, {
      method: "PUT",
      headers: headers({ "content-type": "application/json" }, session.access_token),
      body: JSON.stringify({ password: body.next }),
    });
    await parse(res);
    return { changed: true };
  }

  if (path === "/api/admin/upload" && method === "POST") {
    const match = String(body.dataUrl || "").match(/^data:image\/(png|jpe?g|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) throw new Error("only png, jpeg or webp images are accepted");
    const type = match[1] === "jpeg" ? "jpg" : match[1];
    const bytes = Uint8Array.from(atob(match[2]), (c) => c.charCodeAt(0));
    if (bytes.length > 4_000_000) throw new Error("image is larger than 4 MB");
    const name = `up_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}.${type}`;
    const session = await currentSession();
    const res = await fetch(`${BACKEND.url}/storage/v1/object/media/${name}`, {
      method: "POST",
      headers: headers({ "content-type": `image/${match[1]}`, "x-upsert": "true" }, session.access_token),
      body: bytes,
    });
    await parse(res);
    return { path: `${BACKEND.url}/storage/v1/object/public/media/${name}` };
  }

  /* ----- orders and reservations ----- */
  const intake = path.match(/^\/api\/admin\/(orders|reservations)(?:\/([\w-]+))?$/);
  if (intake) {
    const table = intake[1];
    const id = intake[2];
    if (method === "GET" && !id) {
      const rows = await rest(`${table}?select=*&order=created_at.desc&limit=200`);
      return { rows: legacyRows(rows) };
    }
    if ((method === "PATCH" || method === "PUT") && id) {
      const rows = await rest(`${table}?id=eq.${q(id)}`, {
        method: "PATCH", body, prefer: "return=representation",
      });
      if (!rows.length) throw new Error("not found");
      return { updated: true, row: legacyRow(rows[0]) };
    }
    if (method === "DELETE" && id) {
      const rows = await rest(`${table}?id=eq.${q(id)}`, { method: "DELETE", prefer: "return=representation" });
      return { deleted: rows.length };
    }
  }

  /* ----- content collections ----- */
  const collection = path.match(/^\/api\/admin\/(menu|offers|reviews|gallery|categories)(?:\/([\w-]+))?$/);
  if (collection) {
    const table = TABLES[collection[1]];
    const id = collection[2];
    const order = table === "reviews" ? "date.desc,sort" : "sort,id";

    if (method === "GET" && !id) {
      return { rows: legacyRows(await rest(`${table}?select=*&order=${order}`)) };
    }
    if (method === "POST" && !id) {
      const rows = await rest(table, { method: "POST", body: nativeBody(body), prefer: "return=representation" });
      return { row: legacyRow(rows[0]) };
    }
    if ((method === "PUT" || method === "PATCH") && id) {
      const rows = await rest(`${table}?id=eq.${q(id)}`, {
        method: "PATCH", body: nativeBody(body), prefer: "return=representation",
      });
      if (!rows.length) throw new Error("not found");
      return { row: legacyRow(rows[0]) };
    }
    if (method === "DELETE" && id) {
      const rows = await rest(`${table}?id=eq.${q(id)}`, { method: "DELETE", prefer: "return=representation" });
      return { deleted: rows.length };
    }
  }

  throw new Error(`unknown endpoint ${method} ${path}`);
}

function deepMerge(base, patch) {
  const out = { ...(base || {}) };
  for (const [key, value] of Object.entries(patch || {})) {
    out[key] = value && typeof value === "object" && !Array.isArray(value)
      ? deepMerge(out[key], value)
      : value;
  }
  return out;
}

/* ---------- what the public page needs ---------- */

/** The published site in one call. Throws when the backend is unreachable, so
    the page can fall back to its bundled content. */
export async function loadSiteSnapshot() {
  if (!configured()) throw new Error("backend not configured");
  return rpc("site_snapshot");
}

export async function submitOrder(order) {
  return rpc("create_order", { p: order });
}

export async function submitReservation(reservation) {
  return rpc("create_reservation", { p: reservation });
}

export const isConfigured = configured;

/* ---------- photos ----------
   The dashboard's image field uploads the raw file to the public `media`
   bucket, signed in as the admin. XMLHttpRequest, not fetch, because it is the
   only browser API that reports upload progress, and a 4 MB photo over a phone
   connection needs a progress bar. */

export const UPLOAD_LIMIT = 4 * 1024 * 1024;
export const UPLOAD_TYPES = ["image/png", "image/jpeg", "image/webp"];

export function validateImage(file) {
  if (!file) return "no file";
  if (!UPLOAD_TYPES.includes(file.type)) return "type";
  if (file.size > UPLOAD_LIMIT) return "size";
  return null;
}

export async function uploadImage(file, onProgress) {
  if (!configured()) throw new Error("The backend is not configured yet (see DEPLOY.md).");
  const problem = validateImage(file);
  if (problem === "type") throw new Error("only png, jpeg or webp images are accepted");
  if (problem === "size") throw new Error("image is larger than 4 MB");

  const session = await currentSession();
  if (!session) throw Object.assign(new Error("signed out"), { status: 401 });

  const ext = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
  const name = `up_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}.${ext}`;

  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${BACKEND.url}/storage/v1/object/media/${name}`);
    xhr.setRequestHeader("apikey", BACKEND.anonKey);
    xhr.setRequestHeader("authorization", `Bearer ${session.access_token}`);
    xhr.setRequestHeader("content-type", file.type);
    xhr.setRequestHeader("x-upsert", "true");
    if (onProgress) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress(event.loaded / event.total);
      };
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        if (onProgress) onProgress(1);
        resolve();
      } else {
        let message = `upload failed (${xhr.status})`;
        try { message = JSON.parse(xhr.responseText).message || message; } catch { /* plain text body */ }
        reject(Object.assign(new Error(message), { status: xhr.status }));
      }
    };
    xhr.onerror = () => reject(new Error("upload failed: the connection dropped"));
    xhr.onabort = () => reject(new Error("upload cancelled"));
    xhr.send(file);
  });

  return { path: `${BACKEND.url}/storage/v1/object/public/media/${name}`, name };
}

/** A stored image is either a site path (`assets/img/x.jpg`) or a Storage URL. */
export const imageUrl = (value, { relative = false } = {}) => {
  if (!value) return "";
  if (/^https?:/i.test(value)) return value;
  return relative ? `../${value}` : value;
};

/** The backup button: fetch the whole database and save it as a file. */
export async function downloadBackup() {
  const dump = await api("/api/admin/backup");
  const stamp = new Date().toISOString().slice(0, 10);
  const blob = new Blob([JSON.stringify(dump, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `y3a-backup-${stamp}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return dump;
}
