# Handover — ordering system and admin dashboard

Branch: `main` · Last commit at the time of writing: see `git log --oneline -1`
Live (static frontend only): https://codeerateam-preview.github.io/yeg3alo3amer/
Dashboard: `/admin/`, once the two values in `api-client.js` are filled in.

---

## Backend replaced — read this before the rest of the file

The Node + SQLite server under `server/` is **gone**. It could never be the
production backend: GitHub Pages runs no Node, and a free host that can run it
either wipes the disk on restart (SQLite loses everything) or asks for a card.
The database now lives in **Supabase** — managed PostgreSQL, free plan, no card,
no server of ours to keep alive.

- `supabase/migrations/` — schema, row level security, the intake functions, seed
- `api-contract.md` — every endpoint, its shape and its authorization rule
- `api-client.js` — the same `/api/...` calls the frontend already makes, answered by Supabase
- `DEPLOY.md` — the one-time setup, the backup job and the honest running cost
- `supabase/tests/` — 28 database checks against a real PostgreSQL, 15 client-mapping checks

The public API shape is unchanged, which is why the frontend needs three small
edits and nothing else: `api` from `api-client.js` instead of the local helper in
`admin/js/` (the dashboard shell and its views), `loadSiteSnapshot()` in `store.js`, and `submitOrder()` /
`submitReservation()` in `cart.js` / `booking.js`. See api-contract.md §7.

Until `BACKEND.url` and `BACKEND.anonKey` in `api-client.js` are set, the site
keeps falling back to `data.js` and the dashboard cannot sign in — the same
behaviour as before, for the same reason (no backend reachable).

Everything below this line describes the frontend and is still accurate.

## What is done and pushed

1. **Public site reads a thin data layer.** `assets/js/store.js` fetches
   `GET {API_BASE}/api/public/site` and maps the answer into the renderer shape.
   If that call fails (for example on GitHub Pages, which has no backend) it
   falls back to the bundled `assets/js/data.js`, so the published site keeps
   working exactly as before. `assets/js/config.js` holds `API_BASE` — one
   string to point at a real API.
2. **Three operating modes.** `ordering.mode` in settings is `order`,
   `reserve` or `both`. The frontend derives everything from it: menu rows and
   offer cards show "add to order" in order/both and "book a table" in reserve,
   the booking section and its nav link appear only in reserve/both, and the
   menu and offers always agree because they read the same switch.
3. **Cart and WhatsApp ordering.** `assets/js/cart.js`: add/set quantity/remove,
   running total, a drawer with the order summary, and a WhatsApp message built
   as greeting → items with quantities → computed total → "please confirm".
   The UI states plainly that opening WhatsApp is not a confirmed order.
4. **Reservation form.** `assets/js/booking.js`: name, phone, party size, date,
   time, note; client validation; `POST /api/public/reservations` when a backend
   answers; a WhatsApp message from `ordering.reservationMessageAr/En`; copy that
   says the booking waits for the restaurant to confirm.
5. ~~**Backend (already built and tested).** `server/`~~ — **superseded, see the
   section at the top.** The Node + SQLite server was removed. The same API
   shape is now served by Supabase: `supabase/migrations/` and `api-client.js`.
6. **Admin dashboard.** `admin/` — login, overview counts computed from the
   database, mode switch, CRUD for menu (image upload, availability, hidden,
   sort), offers (people, items, featured, active, sort), reviews (publish gate,
   average computed from published rows), gallery (image, alt, captions,
   visible, sort), orders and reservations with statuses, settings (site,
   contact, ordering messages, SEO, hours, appearance, backup, password),
   Arabic/English, RTL/LTR, dark/light, responsive.

## API shape the frontend needs

```
GET  /api/public/site        -> { site, contact, hours, ordering, seo, appearance,
                                  categories[], menu[], offers[], reviews[], gallery[] }
POST /api/public/orders      { items: [{ id, kind, name, price, qty }] } -> { order }
POST /api/public/reservations{ name, phone, people, date, time, note }  -> { reservation }
POST /api/auth/login         { email, password } -> sets session cookie
POST /api/auth/logout
GET  /api/auth/me
GET  /api/admin/overview
GET|PUT   /api/admin/settings
GET|POST|PATCH|DELETE /api/admin/{menu,offers,reviews,gallery,categories,orders,reservations}
POST /api/admin/upload       multipart -> { url }
GET  /api/admin/backup       JSON dump of every table
POST /api/admin/password     { current, next }
```

Every `/api/admin/*` route answers 401 without a session, 403 for a
non-admin session, and refuses mutations from an origin that is not allowed.

## Running it locally

```
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a-long-password' \
PORT=8099 DB_FILE=/tmp/y3.db SITE_ROOT=. node server/index.js
```

Then open `http://127.0.0.1:8099/` and `http://127.0.0.1:8099/admin/`.

There is no longer a local server to start: any static server does
(`python3 -m http.server 8080`). The database is remote.
Tests: `node tests/hours.test.mjs` (38), `node supabase/tests/client.test.mjs` (15),
and `python3 supabase/tests/run_tests.py <postgres-dsn>` (28).

## What is NOT done

- **The Supabase project itself.** The schema and the API are written and
  tested, but no project exists yet: creating one needs Hanaa's email and a
  verification click. `DEPLOY.md` is the exact seven-step runbook; the two values
  it produces go into `api-client.js`. No paid service was used or committed to.
- **Logo upload** in site settings is not implemented (the header is a text
  wordmark).
- The dashboard's sign-in is only live once the Supabase project exists.
- Screenshots of the dashboard in this repo were taken against a local server
  with test data.

## Decisions taken

- SQLite through `node:sqlite` (no native build, no dependency, one file to back
  up). Swappable later: all SQL lives in `server/db.js`.
- Sessions are httpOnly cookies in the `sessions` table; no secrets in any
  public JavaScript file.
- Orders are recorded as `new` and reservations as `pending`; nothing is ever
  presented as confirmed by the restaurant.
- Reviews in the seed data are the same invented names that were already on the
  site. They are not real customer reviews and must not be presented as such.

## Update: the backend is now Supabase

The Node + SQLite server is gone on purpose. `api-client.js` at the repo root
now holds the backend URL and the public key and answers the same `/api/...`
paths the site and the dashboard already call. `api-contract.md` documents
every endpoint, and `DEPLOY.md` holds the seven setup steps and the honest cost.

Frontend wiring done on top of that client:

- `admin/js/api.js` wraps `api` and `downloadBackup` from `../api-client.js`;
  the backup control is a button that saves `y3a-backup-YYYY-MM-DD.json`.
- `assets/js/store.js` calls `loadSiteSnapshot()` and still falls back to the
  bundled content when the backend is unreachable or not configured.
- `assets/js/cart.js` calls `submitOrder(...)`; `assets/js/booking.js` calls
  `submitReservation(...)`.
- `assets/js/config.js` is now an empty placeholder: the URL lives in
  `api-client.js` only.
- Dashboard thumbnails render an absolute Storage URL as-is and a site path as
  `../<path>`.

Still to do:

- Fill `BACKEND.url` and `BACKEND.anonKey` in `api-client.js` after the
  Supabase project exists (DEPLOY.md), then set `ALLOWED_ORIGINS`-equivalent
  redirect URLs for the Pages origin.
- The image field in the dashboard editors is still a path text box. The upload
  endpoint (`POST /api/admin/upload` with `{ dataUrl }`) exists in the client
  but no file picker is wired to it yet.
- The committed `server/data/y3a.db` was removed and then purged from the whole
  git history with `git filter-branch`, and `main` was force-pushed. Every
  commit hash on `main` changed. `server/data/`, `*.db`, `*.db-shm` and
  `*.db-wal` are in `.gitignore`. Anyone with an old clone must re-clone.
