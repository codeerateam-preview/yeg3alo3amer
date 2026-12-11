# API contract — Yeg3alo 3amer

The site and the dashboard talk to a **Supabase** project: a managed PostgreSQL
database with an HTTP API in front of it. There is no server of ours to deploy,
patch or keep awake, and no `/api` process on GitHub Pages.

- **Base URL:** `https://<project-ref>.supabase.co`
- **Keys:** the **anon** key is public and ships in the browser. It grants
  nothing on its own: every row is gated by row level security. The
  **service_role** key bypasses all of it and must never appear in the repo, the
  page, or a screenshot.
- **Two headers on every request:**

  ```
  apikey: <anon key>
  Authorization: Bearer <anon key>        # a visitor
  Authorization: Bearer <access token>    # a signed-in admin
  ```

**Read this first if you are wiring the frontend.** `api-client.js` at the repo
root already speaks the old `/api/...` vocabulary by calling the endpoints
below. Importing it is the smallest possible change:

```js
// admin/admin.js
import { api } from "../api-client.js";          // replaces the local api() helper

// assets/js/store.js
import { loadSiteSnapshot } from "../api-client.js";
const payload = await loadSiteSnapshot();        // replaces the fetch to /api/public/site

// assets/js/cart.js and assets/js/booking.js
import { submitOrder, submitReservation } from "../api-client.js";
```

The rest of this document is the wire format itself, for anyone working without
the client.

---

## 1. Authentication

Passwords are hashed by Supabase Auth (GoTrue) on the server. The browser never
sees a hash, a password column, or a password in JavaScript. A session is a JWT
plus a refresh token; the JWT is what every admin request carries.

| # | Method | Path | Body | Returns | Authorization |
|---|--------|------|------|---------|---------------|
| 1.1 | POST | `/auth/v1/token?grant_type=password` | `{ "email": "...", "password": "..." }` | `{ access_token, refresh_token, expires_in, user }` | public (rate-limited by Supabase) |
| 1.2 | POST | `/auth/v1/token?grant_type=refresh_token` | `{ "refresh_token": "..." }` | same as 1.1 | public, with a valid refresh token |
| 1.3 | GET | `/auth/v1/user` | — | `{ id, email, ... }` | Bearer access token |
| 1.4 | POST | `/auth/v1/logout` | — | `204` | Bearer access token |
| 1.5 | PUT | `/auth/v1/user` | `{ "password": "new-password" }` | the user object | Bearer access token; the dashboard re-authenticates with 1.1 first so the current password is still checked |

A signed-in user is an admin **only** if their `user_id` is a row in
`public.admins`. Signing up is disabled on the project, and even if a stranger
somehow got an account, every admin endpoint below would refuse them.

**Expiry:** access tokens last one hour. Send 1.2 before the token expires, or
retry once on a `401`.

---

## 2. Public endpoints

These are the only calls a visitor's browser makes. Both writes go through
`SECURITY DEFINER` functions, so a visitor never touches a table directly.

### 2.1 `POST /rest/v1/rpc/site_snapshot`

No body. Returns everything the page renders, in one round trip.

```json
{
  "settings": {
    "site":  { "nameAr": "...", "nameEn": "...", "taglineAr": "...", "taglineEn": "...",
               "descriptionAr": "...", "descriptionEn": "...", "addressAr": "...",
               "addressEn": "...", "copyrightAr": "...", "copyrightEn": "..." },
    "contact": { "whatsapp": "...", "phone": "...", "phoneDisplay": "...", "email": "...",
                 "mapsQuery": "...", "instagram": "", "facebook": "", "tiktok": "" },
    "hours": { "weekdays": { "ar": "...", "en": "...", "open": "12:00", "close": "01:00" },
               "friday":   { "ar": "...", "en": "...", "open": "14:00", "close": "02:00" } },
    "ordering": { "mode": "order|reserve|both", "orderMessageAr": "...", "orderMessageEn": "...",
                  "reservationMessageAr": "...", "reservationMessageEn": "...", "recordOrders": true },
    "seo": { "titleAr": "...", "titleEn": "...", "descriptionAr": "...", "descriptionEn": "..." },
    "appearance": { "defaultTheme": "light|dark" }
  },
  "categories": [ { "id": "grills", "ar": "المشويات", "en": "Grills", "sort": 0 } ],
  "menu":       [ { "id": "dish_kofta", "category_id": "grills", "price": 145,
                    "ar": "...", "en": "...", "desc_ar": "...", "desc_en": "...",
                    "image": "", "available": 1, "sort": 0 } ],
  "offers":     [ { "id": "offer_family", "ar": "...", "en": "...", "people_ar": "...", "people_en": "...",
                    "desc_ar": "...", "desc_en": "...", "items_ar": ["..."], "items_en": ["..."],
                    "price": 899, "image": "assets/img/offer-family.jpg", "featured": 1, "sort": 0 } ],
  "reviews":    [ { "id": "rev_1", "date": "2026-11-28", "stars": 5, "name_ar": "...", "name_en": "...",
                    "text_ar": "...", "text_en": "..." } ],
  "gallery":    [ { "id": "img_ab12cd34", "image": "assets/img/hero.jpg", "caption_ar": "...",
                    "caption_en": "...", "alt_ar": "...", "alt_en": "..." } ],
  "generatedAt": "2026-12-11T01:02:03Z"
}
```

Rules it applies, so the page never has to:

- a hidden dish, a hidden category, an unpublished review and a hidden photo are absent;
- an offer appears only while `active` **and** inside its `starts_at`/`ends_at` window;
- `available`, `featured` are `1`/`0` (the page's renderer reads them that way);
- `menu` is ordered by `sort`, then `id`; `reviews` newest first.

**Authorization:** anyone, including signed-out visitors.

### 2.2 `POST /rest/v1/rpc/create_order`

```json
{ "p": { "mode": "order",
         "items": [ { "id": "dish_kofta", "qty": 2, "kind": "item" },
                    { "id": "offer_family", "qty": 1, "kind": "offer" } ],
         "name": "optional", "phone": "optional", "note": "optional" } }
```

- `items[].id` — a `menu_items.id` (or an `offers.id` when `kind` is `"offer"`).
- `items[].qty` — whole number, 1–99.
- **`price`, `name` and `line` in the request are ignored.** The function reads
  the current price and Arabic name from the database and computes the line and
  the total itself, so a crafted request cannot buy a mixed grill for one pound.

Returns `200`:

```json
{ "id": "ord_9f2c1a7b3d4e", "total": 1189, "status": "new",
  "recorded": true, "note": "The restaurant has not confirmed this order yet." }
```

If the dashboard's "record orders" switch is off, the order is priced but not
stored: `{ "id": null, "status": "not_recorded", "recorded": false, "total": … }`.

Rejections (`400`, see §6): ordering is in `reserve` mode, an empty cart, a
quantity out of range, an item that is hidden, unavailable, or not on the menu,
a malformed phone number, more than 6 orders from one phone number in ten
minutes, or more than 300 orders in an hour from everybody (a flood stop).

**Authorization:** anyone. A visitor cannot read the row back, and cannot read
any order.

### 2.3 `POST /rest/v1/rpc/create_reservation`

```json
{ "p": { "name": "Hanaa", "phone": "01012345678", "people": 4,
         "date": "2026-12-20", "time": "20:30", "note": "by the window" } }
```

Validation, all enforced in the database:

| Field | Rule |
|-------|------|
| `name` | 2–80 characters after trimming |
| `phone` | matches `^[+0-9 ()-]{6,20}$` |
| `people` | whole number, 1–40 |
| `date` | `YYYY-MM-DD`, not in the past, at most 90 days ahead |
| `time` | `HH:MM`, 24-hour |
| `note` | up to 500 characters |

Returns `200`:

```json
{ "id": "res_5b1e9c2f7a0d", "status": "pending", "recorded": true,
  "note": "The restaurant has not confirmed this booking yet." }
```

Rejections: reservations are in `order` mode, a field above fails, more than 3
bookings from one phone number in an hour, or more than 150 bookings an hour in
total.

**Authorization:** anyone. A visitor cannot read reservations back.

---

## 3. Admin endpoints

Every call in this section needs `Authorization: Bearer <access token>` from a
user listed in `public.admins`. Anyone else gets `403` (`42501`) or an empty
list.

### 3.1 `POST /rest/v1/rpc/admin_overview`

No body. Every number is counted from rows at the moment of the call.

```json
{
  "counts": { "menu": 13, "offers": 3, "reviews": 12, "reviewsPublished": 12,
              "ratingAverage": 4.7, "orders": 4, "ordersNew": 2,
              "reservations": 3, "reservationsPending": 1, "gallery": 6 },
  "settings": { … the same object as §2.1 … },
  "recentOrders":       [ { "id": "...", "created_at": "...", "total": 335, "status": "new", "items": [ … ] } ],
  "recentReservations": [ { "id": "...", "created_at": "...", "name": "...", "people": 4,
                            "date": "2026-12-20", "time": "20:30", "status": "pending" } ],
  "recentAudit":        [ { "ts": "...", "actor": "hanaa@…", "action": "menu_items.update", "detail": "dish_kofta" } ],
  "generatedAt": "2026-12-11T01:02:03Z"
}
```

`ratingAverage` is `null` when no review is published. `recentAudit[].actor` is
`"visitor"` for a row a visitor created.

### 3.2 Settings

| Method | Path | Body | Returns |
|--------|------|------|---------|
| GET | `/rest/v1/site_settings?select=data&id=eq.true` | — | `[ { "data": { … } } ]` |
| PATCH | `/rest/v1/site_settings?id=eq.true` | `{ "data": { …full settings object… } }` | `[ { "data": { … } } ]` with `Prefer: return=representation` |

The dashboard sends a partial patch and the client merges it into the stored
object, so `PUT /api/admin/settings` with `{ "ordering": { "mode": "reserve" } }`
changes the mode and leaves every other section alone.

`ordering.mode` is the operating switch and is a real database constraint:

- `"order"` — ordering only; §2.3 refuses bookings;
- `"reserve"` — reservations only; §2.2 refuses orders;
- `"both"` — both open.

Anything else is rejected by the database (`23514`), not by the browser. The
public site sees a change on the next page load; there is nothing to rebuild.

### 3.3 Content collections

`{collection}` is one of `menu`, `offers`, `reviews`, `gallery`, `categories`,
mapped to the tables below. Through `api-client.js` these are the familiar
`/api/admin/<collection>` paths; the raw table paths are in the table.

| Collection | Table | Fields a write may set |
|---|---|---|
| `menu` | `menu_items` | `id`, `category_id`, `price`, `ar`, `en`, `desc_ar`, `desc_en`, `image`, `available`, `hidden`, `sort` |
| `offers` | `offers` | `id`, `ar`, `en`, `people_ar`, `people_en`, `desc_ar`, `desc_en`, `items_ar`, `items_en`, `price`, `image`, `featured`, `active`, `starts_at`, `ends_at`, `sort` |
| `reviews` | `reviews` | `id`, `date`, `stars`, `name_ar`, `name_en`, `text_ar`, `text_en`, `published`, `sort` |
| `gallery` | `gallery` | `id`, `image`, `caption_ar`, `caption_en`, `alt_ar`, `alt_en`, `visible`, `sort` |
| `categories` | `menu_categories` | `id`, `ar`, `en`, `sort`, `hidden` |

| Method | Path | Body | Returns |
|--------|------|------|---------|
| GET | `/rest/v1/{table}?select=*&order=sort,id` (reviews: `order=date.desc,sort`) | — | `[ { …row… } ]` |
| POST | `/rest/v1/{table}` with `Prefer: return=representation` | the fields above | `[ { …new row… } ]` |
| PATCH | `/rest/v1/{table}?id=eq.{id}` with `Prefer: return=representation` | any subset of the fields | `[ { …updated row… } ]` |
| DELETE | `/rest/v1/{table}?id=eq.{id}` | — | `[ { …deleted row… } ]` (empty when the id does not exist) |

Every write is validated by the table itself:

| Field | Rule |
|---|---|
| `price` | `0 … 100000`, two decimals |
| `ar`, `en` | 1–120 characters (80 for categories), trimmed, not empty |
| `desc_ar`, `desc_en` | up to 400 characters |
| `image` | up to 500 characters; a site-relative path or a Storage URL |
| `sort` | `0 … 9999` |
| `stars` | `1 … 5` |
| `date` | a real date |
| `items_ar`, `items_en` | a JSON array of at most 12 strings, each ≤ 80 characters |
| `starts_at`, `ends_at` | `ends_at` may not precede `starts_at` |
| `category_id` | must exist in `menu_categories`; a category with dishes cannot be deleted |
| `id` | unique; omitted → generated (`dish_…`, `off_…`, `rev_…`, `img_…`, `cat_…`) |

`created_at` and `updated_at` are set by the database; `updated_at` moves on
every edit.

### 3.4 Orders

| Method | Path | Body | Returns |
|--------|------|------|---------|
| GET | `/rest/v1/orders?select=*&order=created_at.desc&limit=200` | — | `[ { …order… } ]` |
| PATCH | `/rest/v1/orders?id=eq.{id}` | `{ "status": "confirmed" }` | `[ { …updated order… } ]` |
| DELETE | `/rest/v1/orders?id=eq.{id}` | — | `[ { …deleted order… } ]` |

Order row:

```json
{ "id": "ord_9f2c1a7b3d4e", "created_at": "2026-12-11T01:02:03.123Z",
  "mode": "order", "customer_name": "", "phone": "", "note": "",
  "items": [ { "id": "dish_kofta", "name": "ربع كفتة مشوية", "qty": 2,
               "price": 145, "line": 290, "kind": "item" } ],
  "total": 335, "status": "new", "channel": "whatsapp", "updated_at": "..." }
```

`status` is one of `new`, `confirmed`, `preparing`, `done`, `cancelled`.
`items` is real JSON here; `api-client.js` hands it to the old table as a JSON
string because that table calls `JSON.parse` on it.

### 3.5 Reservations

| Method | Path | Body | Returns |
|--------|------|------|---------|
| GET | `/rest/v1/reservations?select=*&order=created_at.desc&limit=200` | — | `[ { …reservation… } ]` |
| PATCH | `/rest/v1/reservations?id=eq.{id}` | `{ "status": "confirmed" }` | `[ { …updated… } ]` |
| DELETE | `/rest/v1/reservations?id=eq.{id}` | — | `[ { …deleted… } ]` |

```json
{ "id": "res_5b1e9c2f7a0d", "created_at": "...", "name": "Hanaa",
  "phone": "01012345678", "people": 4, "date": "2026-12-20",
  "time": "20:30", "note": "", "status": "pending", "updated_at": "..." }
```

`status` is one of `pending`, `confirmed`, `seated`, `cancelled`.

### 3.6 Backup

`POST /rest/v1/rpc/admin_backup` — no body. Returns the whole database as one
JSON object: `exportedAt`, `settings`, `categories`, `menu`, `offers`,
`reviews`, `gallery`, `orders`, `reservations`, `audit`. This is what the
dashboard's backup button downloads. The scheduled off-site dump in
`.github/workflows/backup.yml` is the other half of the backup path.

### 3.7 Photo upload

`POST /storage/v1/object/media/{filename}` with `content-type: image/png|
image/jpeg|image/webp`, the raw bytes as the body, and
`Authorization: Bearer <access token>`. Up to 4 MB.

Public URL: `https://<project-ref>.supabase.co/storage/v1/object/public/media/{filename}`.

Through `api-client.js`: `POST /api/admin/upload` with `{ "dataUrl": "data:image/jpeg;base64,…" }`
returns `{ "path": "<public URL>" }`. Store that URL in `image`.

**One rendering consequence:** a stored `image` may be a site-relative path
(`assets/img/hero.jpg`, the seeded photos) **or** an absolute Storage URL (a
photo the owner uploaded). Render it as `value.startsWith("http") ? value : "../" + value`
in the dashboard and `value.startsWith("http") ? value : value` on the site.

---

## 4. Authorization matrix

| Resource | anon (visitor) | signed-in non-admin | admin |
|---|---|---|---|
| `site_snapshot()` | ✅ | ✅ | ✅ |
| `create_order()`, `create_reservation()` | ✅ | ✅ | ✅ |
| `menu_categories`, `menu_items` | read published only | read published only | full |
| `offers` | read active & in date range | same | full |
| `reviews` | read published | same | full |
| `gallery` | read visible | same | full |
| `site_settings` | read | read | read + write |
| `orders`, `reservations` | **no access** | **no access** | read, update, delete |
| `admins` | **no access** | own row only | own row only |
| `audit_log` | **no access** | **no access** | read |
| `admin_overview()`, `admin_backup()` | `403` | `403` | ✅ |
| Storage `media` | read | read | read, upload, delete |

`orders` and `reservations` are unreachable for a visitor even with the public
key, because the visitor has no table grant and no policy: the two intake
functions are the only door in. Nothing a visitor sends can be read back by
another visitor.

---

## 5. Errors

PostgREST answers with an HTTP status and this body:

```json
{ "code": "P0001", "details": "mode_reserve_only", "hint": null,
  "message": "ordering is closed right now" }
```

| HTTP | `code` | Meaning |
|---|---|---|
| 400 | `P0001` | a rule refused the write; `message` is written to be shown to the owner, `details` carries the machine-readable reason |
| 400 | `22023` | a field is missing or malformed |
| 400 | `23514` | a check constraint refused the value (price, stars, mode, date) |
| 401 | — | no token, or the token expired → refresh (§1.2) and retry once |
| 403 | `42501` | not an admin |
| 404 | `PGRST116` | asked for a single row and found none |
| 409 | `23505` | duplicate id |
| 409 | `23503` | referenced row missing, or the row is still referenced |

Machine-readable `details` values from the intake functions:
`mode_reserve_only`, `mode_order_only`, `unavailable_item`, `rate_limited`,
`flood_stop`.

`api-client.js` throws `Error` with `.message`, `.status` and `.code` set, which
is what the dashboard's `try/catch` already expects.

---

## 6. Limits worth knowing

- Order intake: 6 orders per phone number per 10 minutes; 300 orders per hour
  across everybody (a flood stop, far above a real dinner service).
- Reservations: 3 per phone number per hour; 150 per hour across everybody.
- Uploads: 4 MB, png/jpeg/webp only.
- Access token: 1 hour. Refresh token: rotated on every refresh.
- Database: 500 MB, file storage 1 GB, 5 GB egress per month on the free plan.

---

## 7. What the frontend must change

Four edits, none of them structural:

1. `admin/admin.js` — import `api` from `../api-client.js` instead of the local
   `api()` helper, and set `API = ""` (the client holds the project URL).
2. `assets/js/store.js` — `loadSiteSnapshot()` instead of
   `fetch(API_BASE + "/api/public/site")`. Its existing `catch` still falls back
   to the bundled content when the backend is unreachable, which is what will
   happen until the project URL is filled in.
3. `assets/js/cart.js` and `assets/js/booking.js` — `submitOrder(...)` and
   `submitReservation(...)` instead of the two `fetch` calls. Both already
   tolerate a failure.
4. The backup button in `admin/admin.js` is an `<a href="/api/admin/backup">`.
   There is no such URL any more. Make it a button that calls
   `downloadBackup()` from `api-client.js`; it fetches the dump and saves
   `y3a-backup-YYYY-MM-DD.json`.

Plus the image rendering rule in §3.7, and two values in `api-client.js`
(`BACKEND.url`, `BACKEND.anonKey`) once the project exists.

The client absorbs the two differences the old server hid: it turns the forms'
`1`/`0` checkboxes into real booleans and a blank date into `NULL` on the way
out (§3.3 wants real types), and turns a stored order's `items` back into the
JSON string the orders table parses on the way in.
