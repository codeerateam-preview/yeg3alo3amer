# Handover — ordering system and admin dashboard

Branch: `main` · Last commit at the time of writing: see `git log --oneline -1`
Live (static frontend only): https://codeerateam-preview.github.io/yeg3alo3amer/
Dashboard (only on the running Node server): `/admin/`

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
5. **Backend (already built and tested).** `server/` — Node, no dependencies:
   - `index.js` static server + router, `/`, `/admin/`, `/uploads/`
   - `db.js` SQLite via `node:sqlite`, schema for users, sessions, settings,
     categories, menu_items, offers, reviews, gallery, orders, reservations,
     audit; scrypt password hashing; hour labels derived from the stored times
   - `core.js` bootstrap, env config, origin allowlist (own host always allowed)
   - `routes.js` public API + admin API (session + role admin, mutations also
     require an allowed origin)
   - `throttle.js` 8 failed logins per IP+account per 15 minutes
   - `seed.js` seeds menu, offers, reviews and gallery from the existing content
   - `test/api.test.mjs` 18 tests, all passing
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
Tests: `node --test server/test/api.test.mjs` (18) and `node tests/hours.test.mjs` (38).

## What is NOT done

- **Hosting.** GitHub Pages cannot run Node or keep a database. The backend is
  built and tested but not deployed anywhere, because standing it up needs an
  account created with Hanaa's email plus a verification click. Whoever takes
  the backend half should pick the free-tier host and database, deploy `server/`,
  set `ADMIN_EMAIL`/`ADMIN_PASSWORD`/`ALLOWED_ORIGINS`, mount a persistent disk
  for the SQLite file, and then set `API_BASE` in `assets/js/config.js` to that
  origin. No paid service was used or committed to.
- **Logo upload** in site settings is not implemented (the header is a text
  wordmark).
- The dashboard is not reachable on the Pages domain; it only exists on a
  running server.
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
