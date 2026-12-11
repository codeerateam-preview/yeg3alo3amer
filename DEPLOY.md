# Deploying the backend

Five minutes of clicking, no card, no server to look after. Everything below is
the one-time setup; after it, the site on GitHub Pages and the dashboard at
`/admin/` both talk straight to the database.

Nothing in this file costs money. The only thing it asks for is a free account.

---

## What you are creating

One **Supabase** project: a managed PostgreSQL database with an HTTP API, an
auth service and file storage in front of it. It replaces the `/api` Node
process entirely — GitHub Pages cannot run one, and a small restaurant should
not have to keep one alive.

- **Free plan:** 500 MB database, 1 GB file storage, 5 GB egress a month,
  unlimited API requests, 2 projects.
- **Paused after one week with no activity** (see *Keeping it awake* below).
- **No automated backups on the free plan** — that is why this repo carries a
  scheduled dump instead (see *Backups*).

---

## 1. Create the project

1. Go to <https://supabase.com/dashboard> and sign in with GitHub or email.
2. **New project** → name it `yeg3alo3amer`.
3. **Database password:** let it generate one, then copy it somewhere safe.
   It is shown once and is needed for backups.
4. **Region:** pick the one closest to Cairo that the list offers. The database
   should sit near the restaurant's customers, not near you.
5. **Plan:** Free. It does not ask for a card.

Wait for the project to finish provisioning (about two minutes).

---

## 2. Create the tables

**SQL Editor → New query**, then paste and run each file from
`supabase/migrations/` **in this order**:

| Order | File | What it does |
|---|---|---|
| 1 | `0000_helpers.sql` | validation helpers |
| 2 | `0001_schema.sql` | the tables, their constraints, indexes |
| 3 | `0002_auth.sql` | the admin allowlist, `is_admin()`, the change log |
| 4 | `0003_rls.sql` | row level security policies and grants |
| 5 | `0004_api.sql` | the functions the browser calls |
| 6 | `0005_storage.sql` | the public `media` photo bucket |
| 7 | `0006_seed.sql` | the menu, offers, reviews and photos |

Run them one at a time; each ends with `Success. No rows returned`.

With the Supabase CLI instead:

```bash
supabase link --project-ref <your-project-ref>
supabase db push          # runs every file in supabase/migrations in order
```

`0006_seed.sql` only fills empty tables, so running it twice is harmless.

---

## 3. Create the admin user

The dashboard has no sign-up screen on purpose. The account is made once, here.

1. **Authentication → Users → Add user → Create new user.**
2. Email: the owner's real address. Password: at least 12 characters.
3. Tick **Auto Confirm User** (otherwise the first sign-in waits for an email
   that the free plan sends slowly).
4. Copy the new user's **UID**.
5. Back in the **SQL Editor**, run this with that UID:

```sql
insert into public.admins (user_id, email)
values ('paste-the-uid-here', 'the-same-email@example.com');
```

That row is the entire admin list. Delete it and the account can sign in but can
do nothing. To add a second admin, repeat the two steps.

---

## 4. Lock the project down

**Authentication → Sign In / Providers → Email:**

- Turn **Allow new users to sign up** **off**. Nobody can create an account on
  their own, so the only accounts that exist are the ones you made.
- Turn **Leaked password protection** **on**.

**Authentication → Sessions:** access token lifetime `3600` seconds (the
default). The client refreshes it automatically.

Then confirm the public key really is harmless:

```bash
# with the anon key only, this must fail
curl -s -X POST "https://<ref>.supabase.co/rest/v1/orders" \
  -H "apikey: <anon key>" -H "authorization: Bearer <anon key>" \
  -H "content-type: application/json" -d '{"items":[],"total":0}'
# expected: a permission error, not a created row
```

---

## 5. Point the site at it

**Project Settings → API** gives you two values:

- **Project URL** — `https://<ref>.supabase.co`
- **anon / public key** — a long `eyJ…` string. Public by design.

Put both in `api-client.js` at the repo root:

```js
export const BACKEND = {
  url: "https://<ref>.supabase.co",
  anonKey: "eyJ…",
};
```

The **service_role** key on the same page bypasses every rule. It belongs in no
file in this repo, no browser, no screenshot. If it ever leaks, rotate it there.

Commit, push, and the site is live on the same GitHub Pages URL.

---

## 6. Backups

The free plan has no automatic backups, so the repo carries its own:
`.github/workflows/backup.yml` dumps the database every night and keeps the file
as a workflow artifact for 90 days.

1. **Project Settings → Database → Connection string → URI** (use the
   **Session pooler** string, port `5432`). Replace the password placeholder
   with the database password from step 1.
2. In GitHub: **Settings → Secrets and variables → Actions → New repository
   secret** → name `SUPABASE_DB_URL`, value the whole URI.
3. **Actions → Database backup → Run workflow** to prove it works once.

Restoring is `pg_restore` into a fresh project, or paste the dashboard's own
JSON export (Settings → Backup in the dashboard) back through the SQL editor.
The dashboard export is a second, manual copy that needs no tooling at all: open
the dashboard, press Backup, keep the file.

---

## 7. Keeping it awake

A free project pauses after a week with no requests. A paused project means the
site falls back to its bundled content and the dashboard cannot sign in until
someone opens the Supabase dashboard and restores it.

`.github/workflows/keepalive.yml` sends one real request a day so the project
stays active. Turn it on with two repository **variables** (not secrets, they
are public anyway): **Settings → Secrets and variables → Actions → Variables**

- `SUPABASE_URL` — `https://<ref>.supabase.co`
- `SUPABASE_ANON_KEY` — the anon key from step 5

This is a workaround for a free-plan behaviour, not a feature of the site. If the
restaurant is busy enough that a pause would be embarrassing, the honest fix is
the Pro plan (see *Cost* below).

---

## 8. Check it works

In order, on the live site:

1. The menu, offers and reviews load (they come from the database now — open
   `/rest/v1/…` in the network tab and you should see the RPC call).
2. Place an order. It opens WhatsApp as before, and the order appears under
   **Orders** in `/admin/` within a refresh.
3. Sign in at `/admin/` with the admin email and password.
4. Change a price, save, reload the public page: the new price is there, with no
   deploy.
5. Switch the mode to **reservations only**, reload the site: ordering is gone,
   the booking form still works.
6. Press **Backup** and confirm a JSON file downloads with the menu inside it.
7. Open the site in a private window and confirm `/admin/` asks for a password
   and no order data is visible anywhere.

---

## Cost, honestly

| | Free | Pro |
|---|---|---|
| Price | **$0** | **$25 / month** (first project included) |
| Database | 500 MB | 8 GB |
| File storage | 1 GB | 100 GB |
| Egress | 5 GB / month | 250 GB |
| Automated backups | **none** — use the workflow in step 6 | daily, 7 days |
| Pausing | **after 1 week idle** — use the workflow in step 7 | never |
| Projects | 2 active | unlimited |

What a real restaurant actually uses: the whole menu, a few hundred photos at
~200 KB each, and a few dozen orders a day. That is tens of megabytes, well
inside 500 MB, and nowhere near 5 GB of egress. **The free plan is enough to run
this site for a real client.** What it does not cover:

- **No automated backups.** Covered by the workflow, which is a real dump but
  lives in GitHub rather than in Supabase.
- **Pausing after a week of silence.** Covered by the keep-alive ping, which is
  a workaround; a paused project is a manual restore.
- **No support contract.** Community support only.
- **If it ever outgrows 500 MB** (a year of order history with photos), the jump
  is to Pro at $25/month. Deleting old orders in the dashboard is the cheaper
  answer for a restaurant.

Optional, not required: a custom domain is about $10–12 a year at any registrar.
The GitHub Pages address works fine and costs nothing.
