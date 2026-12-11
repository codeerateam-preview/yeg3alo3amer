#!/usr/bin/env python3
"""
run_tests.py — the migration test suite.

Runs the real migrations against a real PostgreSQL server and then exercises
them the way PostgREST does: switch to the `anon` or `authenticated` role and
set `request.jwt.claims`, exactly as PostgREST does for a request carrying a
JWT. Nothing here is mocked except the auth schema (see 00_supabase_shim.sql).

    python3 supabase/tests/run_tests.py "postgresql://postgres@/y3a?host=/tmp/pgdata"

Exit code 0 means every check passed. Needs psycopg2; it is a development tool
and is never part of the deployed site.
"""
import json
import os
import sys
import glob
import psycopg2

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ALL_MIGRATIONS = sorted(glob.glob(os.path.join(ROOT, "supabase", "migrations", "0*.sql")))
# The storage migration uses the `storage` schema, which only exists inside a
# Supabase project. It is skipped here and flagged in the report as untested.
MIGRATIONS = [m for m in ALL_MIGRATIONS if "storage" not in os.path.basename(m)]
SKIPPED = [m for m in ALL_MIGRATIONS if "storage" in os.path.basename(m)]
SHIM = os.path.join(ROOT, "supabase", "tests", "00_supabase_shim.sql")

ADMIN_UID = "11111111-1111-1111-1111-111111111111"
OTHER_UID = "22222222-2222-2222-2222-222222222222"

passed, failed = [], []


def check(name, fn):
    try:
        fn()
        passed.append(name)
        print(f"  PASS  {name}")
    except AssertionError as exc:
        failed.append((name, str(exc)))
        print(f"  FAIL  {name}\n          {exc}")
    except Exception as exc:  # noqa: BLE001 - a crash is a failure, not a skip
        failed.append((name, f"{type(exc).__name__}: {exc}"))
        print(f"  FAIL  {name}\n          {type(exc).__name__}: {exc}")


def eq(got, want, label=""):
    assert got == want, f"{label} expected {want!r}, got {got!r}"


def raises(fn, *, contains=None, sqlstate=None, label=""):
    """The call must fail; optionally with this message fragment or SQLSTATE."""
    try:
        fn()
    except Exception as exc:  # noqa: BLE001
        msg = str(exc)
        if contains and contains.lower() not in msg.lower():
            raise AssertionError(f"{label} failed for the wrong reason: {msg.strip()[:200]}")
        if sqlstate and getattr(exc, "pgcode", None) != sqlstate:
            raise AssertionError(f"{label} wrong SQLSTATE {getattr(exc, 'pgcode', None)}: {msg.strip()[:200]}")
        return exc
    raise AssertionError(f"{label} should have been rejected but was accepted")


class DB:
    """One connection; helpers to act as a role for the duration of a statement."""

    def __init__(self, dsn):
        self.conn = psycopg2.connect(dsn)
        self.conn.autocommit = True

    def _run(self, sql, params=None):
        with self.conn.cursor() as cur:
            cur.execute(sql, params or ())
            if cur.description:
                return cur.fetchall()

    def as_role(self, role, uid=None, claims=None):
        self._run("reset role")
        self._run("select set_config('request.jwt.claims', %s, false)",
                  (json.dumps(claims or ({"sub": uid, "role": role} if uid else {"role": role})),))
        self._run(f"set role {role}")

    def as_super(self):
        self._run("reset role")
        self._run("select set_config('request.jwt.claims', '', false)")

    def scalar(self, sql, params=None):
        rows = self._run(sql, params)
        return rows[0][0] if rows else None

    def json1(self, sql, params=None):
        value = self.scalar(sql, params)
        # psycopg2 already hands back a dict for a jsonb column.
        return value if isinstance(value, (dict, list)) else json.loads(value)

    def rows(self, sql, params=None):
        return self._run(sql, params)

    def x(self, sql, params=None):
        return self._run(sql, params)


def build(dsn_admin):
    admin = psycopg2.connect(dsn_admin)
    admin.autocommit = True
    with admin.cursor() as cur:
        cur.execute("drop database if exists y3a_test")
        cur.execute("create database y3a_test")
    admin.close()

    dsn = dsn_admin.replace("/postgres?", "/y3a_test?")
    conn = psycopg2.connect(dsn)
    conn.autocommit = True
    for path in [SHIM] + MIGRATIONS:
        with conn.cursor() as cur:
            cur.execute(open(path, encoding="utf-8").read())
        print(f"applied {os.path.basename(path)}")
    conn.close()
    for path in SKIPPED:
        print(f"skipped {os.path.basename(path)} (needs the Supabase storage schema)")
    return dsn


def main():
    dsn_admin = sys.argv[1] if len(sys.argv) > 1 else "postgresql://postgres@/postgres?host=/tmp/pgdata"
    dsn = build(dsn_admin)
    db = DB(dsn)
    db.as_super()
    SOON = db.scalar("select (current_date + 30)::text")
    FAR = db.scalar("select (current_date + 200)::text")
    PAST = db.scalar("select (current_date - 1)::text")

    # Two auth users: one on the admin allowlist, one not.
    db.as_super()
    db.x("insert into auth.users (id, email, encrypted_password) values (%s,'hanaa@yeg3alo3amer.com','x'),(%s,'someone@example.com','y')",
         (ADMIN_UID, OTHER_UID))
    db.x("insert into public.admins (user_id, email) values (%s,'hanaa@yeg3alo3amer.com')", (ADMIN_UID,))

    print("\n== public reads ==")

    def snapshot_shape():
        db.as_role("anon")
        snap = db.json1("select public.site_snapshot()")
        eq(len(snap["menu"]), 13, "menu rows")
        eq(len(snap["categories"]), 6, "categories")
        eq(len(snap["offers"]), 3, "offers")
        eq(len(snap["reviews"]), 12, "reviews")
        eq(len(snap["gallery"]), 6, "gallery")
        eq(snap["settings"]["ordering"]["mode"], "both", "mode")
        eq(snap["settings"]["contact"]["whatsapp"], "201012345678", "whatsapp")
        eq(snap["menu"][0]["available"], 1, "available is 1/0 for the renderer")
        assert snap["generatedAt"].endswith("Z"), snap["generatedAt"]

    def hidden_rows_stay_out():
        db.as_super()
        db.x("update public.menu_items set hidden = true where id = 'dish_kofta'")
        db.x("update public.reviews set published = false where id = 'rev_1'")
        db.x("update public.menu_categories set hidden = true where id = 'drinks'")
        db.as_role("anon")
        snap = db.json1("select public.site_snapshot()")
        eq(len(snap["menu"]), 12, "hidden dish removed")
        eq(len(snap["reviews"]), 11, "unpublished review removed")
        eq(len(snap["categories"]), 5, "hidden category removed")
        assert not any(m["id"] == "dish_kofta" for m in snap["menu"])
        # and the table itself honours the same rule
        eq(db.scalar("select count(*) from public.menu_items"), 12, "RLS hides it from direct reads too")
        db.as_super()
        db.x("update public.menu_items set hidden = false where id = 'dish_kofta'")
        db.x("update public.reviews set published = true where id = 'rev_1'")
        db.x("update public.menu_categories set hidden = false where id = 'drinks'")

    def scheduled_offers_respect_their_dates():
        db.as_super()
        db.x("insert into public.offers (id, ar, en, price, starts_at, ends_at) values "
             "('offer_future','عرض قادم','Future offer',100,current_date + 5,current_date + 9)")
        db.as_super()
        db.as_role("anon")
        snap = db.json1("select public.site_snapshot()")
        eq(len(snap["offers"]), 3, "a not-yet-started offer is not published")
        eq(db.scalar("select count(*) from public.offers"), 3, "RLS agrees with the snapshot")
        db.as_super()
        db.x("delete from public.offers where id = 'offer_future'")

    def visitors_cannot_read_intake():
        db.as_super()
        db.x("insert into public.orders (items, total) values "
             "('[{\"id\":\"x\",\"name\":\"x\",\"qty\":1,\"price\":1,\"line\":1,\"kind\":\"item\"}]'::jsonb, 1)")
        db.as_role("anon")
        raises(lambda: db.rows("select * from public.orders"), sqlstate="42501", label="anon select orders")
        raises(lambda: db.rows("select * from public.reservations"), sqlstate="42501", label="anon select reservations")
        raises(lambda: db.rows("select * from public.admins"), sqlstate="42501", label="anon select admins")
        raises(lambda: db.rows("select * from public.audit_log"), sqlstate="42501", label="anon select audit")

    def visitors_cannot_write_content():
        db.as_role("anon")
        raises(lambda: db.x("insert into public.menu_items (category_id, price, ar, en) values ('grills', 1, 'x', 'y')"),
               label="anon insert menu")
        raises(lambda: db.x("update public.menu_items set price = 1"), label="anon update menu")
        raises(lambda: db.x("delete from public.menu_items"), label="anon delete menu")
        raises(lambda: db.x("update public.site_settings set data = '{}'::jsonb"), label="anon update settings")

    for name, fn in [
        ("site_snapshot returns the whole published site", snapshot_shape),
        ("hidden dish, unpublished review and hidden category stay off the site", hidden_rows_stay_out),
        ("a scheduled offer is published only inside its dates", scheduled_offers_respect_their_dates),
        ("a visitor cannot read orders, reservations, admins or the log", visitors_cannot_read_intake),
        ("a visitor cannot write or delete content", visitors_cannot_write_content),
    ]:
        check(name, fn)

    print("\n== order intake ==")

    def order_totals_come_from_the_database():
        db.as_role("anon")
        out = db.json1("select public.create_order(%s::jsonb)", (json.dumps(
            {"mode": "order", "items": [{"id": "dish_kofta", "qty": 2}, {"id": "dish_rice", "qty": 1}]}),))
        # kofta 145 x2 = 290, rice 45 x1 = 45
        eq(float(out["total"]), 335.0, "total")
        eq(out["status"], "new")
        assert out["id"].startswith("ord_"), out["id"]
        db.as_super()
        stored = db.json1("select items from public.orders where id = %s", (out["id"],))
        eq(float(stored[0]["price"]), 145.0, "line price stored from the menu")
        eq(float(db.scalar("select total from public.orders where id = %s", (out["id"],))), 335.0)

    def a_client_cannot_set_its_own_price():
        db.as_role("anon")
        out = db.json1("select public.create_order(%s::jsonb)", (json.dumps(
            {"items": [{"id": "dish_mixgrill", "qty": 1, "price": 0.01, "line": 0.01, "name": "free"}]}),))
        eq(float(out["total"]), 320.0, "price came from the menu, not the request")
        db.as_super()
        stored = db.json1("select items from public.orders where id = %s", (out["id"],))
        eq(float(stored[0]["price"]), 320.0)
        eq(stored[0]["name"], "ميكس جريل", "name came from the menu, not the request")

    def an_offer_can_be_ordered_at_its_own_price():
        db.as_role("anon")
        out = db.json1("select public.create_order(%s::jsonb)", (json.dumps(
            {"items": [{"id": "offer_family", "qty": 1, "kind": "offer"}]}),))
        eq(float(out["total"]), 899.0, "offer price")

    def bad_lines_are_rejected():
        db.as_role("anon")
        cases = [
            ({"items": []}, "at least one item"),
            ({"items": [{"id": "dish_kofta", "qty": 0}]}, "between 1 and 99"),
            ({"items": [{"id": "dish_kofta", "qty": 100}]}, "between 1 and 99"),
            ({"items": [{"id": "nope", "qty": 1}]}, "not available"),
            ({"items": [{"id": "dish_kofta", "qty": "two"}]}, "whole number"),
            ({"items": "not-an-array"}, "must be an array"),
            ({"items": [{"id": "dish_kofta", "qty": 1}], "phone": "abc"}, "phone"),
        ]
        for payload, fragment in cases:
            raises(lambda p=payload: db.json1("select public.create_order(%s::jsonb)", (json.dumps(p),)),
                   contains=fragment, label=str(payload)[:60])

    def an_unavailable_dish_cannot_be_ordered():
        db.as_super()
        db.x("update public.menu_items set available = false where id = 'dish_kebab'")
        db.as_role("anon")
        raises(lambda: db.json1("select public.create_order(%s::jsonb)",
                                (json.dumps({"items": [{"id": "dish_kebab", "qty": 1}]}),)),
               contains="not available")
        db.as_super()
        db.x("update public.menu_items set available = true where id = 'dish_kebab'")

    def ordering_mode_is_enforced():
        db.as_super()
        db.x("update public.site_settings set data = jsonb_set(data, '{ordering,mode}', '\"reserve\"')")
        db.as_role("anon")
        exc = raises(lambda: db.json1("select public.create_order(%s::jsonb)",
                                      (json.dumps({"items": [{"id": "dish_kofta", "qty": 1}]}),)),
                     contains="ordering is closed")
        assert "mode_reserve_only" in str(exc)
        snap = db.json1("select public.site_snapshot()")
        eq(snap["settings"]["ordering"]["mode"], "reserve", "the site sees the new mode at once")
        db.as_super()
        db.x("update public.site_settings set data = jsonb_set(data, '{ordering,mode}', '\"both\"')")

    def recording_can_be_switched_off():
        db.as_super()
        db.x("update public.site_settings set data = jsonb_set(data, '{ordering,recordOrders}', 'false')")
        before = db.scalar("select count(*) from public.orders")
        db.as_role("anon")
        out = db.json1("select public.create_order(%s::jsonb)",
                       (json.dumps({"items": [{"id": "dish_kofta", "qty": 1}]}),))
        eq(out["recorded"], False, "recorded flag")
        eq(float(out["total"]), 145.0, "total still quoted")
        db.as_super()
        eq(db.scalar("select count(*) from public.orders"), before, "no row was written")
        db.x("update public.site_settings set data = jsonb_set(data, '{ordering,recordOrders}', 'true')")

    def one_number_cannot_flood_orders():
        db.as_super()
        db.x("delete from public.orders")
        db.as_role("anon")
        for _ in range(6):
            db.json1("select public.create_order(%s::jsonb)",
                     (json.dumps({"phone": "01000000000", "items": [{"id": "dish_rice", "qty": 1}]}),))
        raises(lambda: db.json1("select public.create_order(%s::jsonb)",
                                (json.dumps({"phone": "01000000000", "items": [{"id": "dish_rice", "qty": 1}]}),)),
               contains="too many orders")

    def a_script_cannot_fill_the_order_table():
        db.as_super()
        db.x("delete from public.orders")
        db.x("""insert into public.orders (items, total, created_at)
                select '[{"id":"x","name":"x","qty":1,"price":1,"line":1,"kind":"item"}]'::jsonb, 1, now()
                from generate_series(1, 300)""")
        db.as_role("anon")
        raises(lambda: db.json1("select public.create_order(%s::jsonb)",
                                (json.dumps({"items": [{"id": "dish_rice", "qty": 1}]}),)),
               contains="not taking orders")
        db.as_super()
        db.x("delete from public.orders")

    for name, fn in [
        ("a flood of orders is stopped before it fills the table", a_script_cannot_fill_the_order_table),
        ("an order's total is computed from the menu table", order_totals_come_from_the_database),
        ("a request cannot set its own price or item name", a_client_cannot_set_its_own_price),
        ("an offer is charged at the offer's price", an_offer_can_be_ordered_at_its_own_price),
        ("bad order lines are rejected with a readable reason", bad_lines_are_rejected),
        ("a dish marked unavailable cannot be ordered", an_unavailable_dish_cannot_be_ordered),
        ("ordering-only mode blocks orders", ordering_mode_is_enforced),
        ("turning recording off quotes the order without storing it", recording_can_be_switched_off),
        ("one phone number cannot flood the order table", one_number_cannot_flood_orders),
    ]:
        check(name, fn)

    print("\n== reservation intake ==")

    def reservation_happy_path():
        db.as_super()
        db.x("delete from public.reservations")
        db.as_role("anon")
        out = db.json1("select public.create_reservation(%s::jsonb)", (json.dumps({
            "name": "Hanaa", "phone": "01012345678", "people": 4,
            "date": SOON, "time": "20:30", "note": "by the window"}),))
        eq(out["status"], "pending")
        assert out["id"].startswith("res_"), out["id"]
        db.as_super()
        eq(db.scalar("select count(*) from public.reservations where id = %s", (out["id"],)), 1)

    def reservation_validation():
        db.as_role("anon")
        cases = [
            ({"name": "H", "phone": "01012345678", "people": 2, "date": SOON, "time": "20:30"}, "name"),
            ({"name": "Hanaa", "phone": "12", "people": 2, "date": SOON, "time": "20:30"}, "phone"),
            ({"name": "Hanaa", "phone": "01012345678", "people": 0, "date": SOON, "time": "20:30"}, "party size"),
            ({"name": "Hanaa", "phone": "01012345678", "people": 41, "date": SOON, "time": "20:30"}, "party size"),
            ({"name": "Hanaa", "phone": "01012345678", "people": 2, "date": PAST, "time": "20:30"}, "passed"),
            ({"name": "Hanaa", "phone": "01012345678", "people": 2, "date": FAR, "time": "20:30"}, "90 days"),
            ({"name": "Hanaa", "phone": "01012345678", "people": 2, "date": SOON, "time": "8pm"}, "HH:MM"),
            ({"name": "Hanaa", "phone": "01012345678", "people": 2, "date": "2030-02-31", "time": "20:30"}, "date"),
            ({"name": "Hanaa", "phone": "01012345678", "people": 2, "date": "15/01/2030", "time": "20:30"}, "YYYY-MM-DD"),
        ]
        for payload, fragment in cases:
            raises(lambda p=payload: db.json1("select public.create_reservation(%s::jsonb)", (json.dumps(p),)),
                   contains=fragment, label=str(payload)[:70])

    def reservation_mode_and_throttle():
        db.as_super()
        db.x("update public.site_settings set data = jsonb_set(data, '{ordering,mode}', '\"order\"')")
        db.as_role("anon")
        raises(lambda: db.json1("select public.create_reservation(%s::jsonb)", (json.dumps({
            "name": "Hanaa", "phone": "01012345678", "people": 2, "date": SOON, "time": "20:30"}),)),
               contains="reservations are closed")
        db.as_super()
        db.x("update public.site_settings set data = jsonb_set(data, '{ordering,mode}', '\"both\"')")
        db.x("delete from public.reservations")
        db.as_role("anon")
        for _ in range(3):
            db.json1("select public.create_reservation(%s::jsonb)", (json.dumps({
                "name": "Hanaa", "phone": "01111111111", "people": 2, "date": SOON, "time": "20:30"}),))
        raises(lambda: db.json1("select public.create_reservation(%s::jsonb)", (json.dumps({
            "name": "Hanaa", "phone": "01111111111", "people": 2, "date": SOON, "time": "20:30"}),)),
               contains="too many bookings")

    for name, fn in [
        ("a valid reservation is stored as pending", reservation_happy_path),
        ("every reservation field is validated", reservation_validation),
        ("reservation-only mode blocks bookings, and one phone cannot flood them", reservation_mode_and_throttle),
    ]:
        check(name, fn)

    print("\n== authorization ==")

    def a_signed_in_stranger_gets_nothing_extra():
        db.as_role("authenticated", OTHER_UID)
        eq(db.scalar("select count(*) from public.orders"), 0, "orders visible to a non-admin")
        eq(db.scalar("select count(*) from public.admins"), 0, "admins visible to a non-admin")
        raises(lambda: db.x("insert into public.menu_items (category_id, price, ar, en) values ('grills', 1, 'x', 'y')"),
               sqlstate="42501", label="non-admin insert")
        raises(lambda: db.json1("select public.admin_overview()"), sqlstate="42501", label="non-admin overview")
        raises(lambda: db.json1("select public.admin_backup()"), sqlstate="42501", label="non-admin backup")
        eq(db.scalar("select public.is_admin()"), False)

    def the_admin_can_run_the_dashboard():
        db.as_role("authenticated", ADMIN_UID)
        eq(db.scalar("select public.is_admin()"), True)
        eq(db.scalar("select count(*) from public.admins"), 1, "admin sees their own allowlist row")
        db.x("insert into public.menu_items (id, category_id, price, ar, en) values ('dish_test','grills',10,'تجربة','Test')")
        eq(db.scalar("select count(*) from public.menu_items where id = 'dish_test'"), 1)
        db.x("update public.menu_items set price = 12.5 where id = 'dish_test'")
        eq(float(db.scalar("select price from public.menu_items where id = 'dish_test'")), 12.5)
        # a hidden row is visible to the admin and invisible to the site
        db.x("update public.menu_items set hidden = true where id = 'dish_test'")
        eq(db.scalar("select count(*) from public.menu_items where id = 'dish_test'"), 1, "admin still sees hidden rows")
        db.as_role("anon")
        eq(db.scalar("select count(*) from public.menu_items where id = 'dish_test'"), 0, "visitor does not")
        db.as_role("authenticated", ADMIN_UID)
        db.x("delete from public.menu_items where id = 'dish_test'")

    def admin_sees_and_moves_orders():
        db.as_super()
        db.x("delete from public.orders")
        db.as_role("anon")
        out = db.json1("select public.create_order(%s::jsonb)",
                       (json.dumps({"items": [{"id": "dish_kofta", "qty": 1}]}),))
        db.as_role("authenticated", ADMIN_UID)
        eq(db.scalar("select count(*) from public.orders"), 1)
        db.x("update public.orders set status = 'confirmed' where id = %s", (out["id"],))
        eq(db.scalar("select status from public.orders where id = %s", (out["id"],)), "confirmed")
        raises(lambda: db.x("update public.orders set status = 'banana' where id = %s", (out["id"],)),
               sqlstate="23514", label="invalid status")

    def overview_numbers_are_counted_from_rows():
        db.as_super()
        db.x("delete from public.orders")
        db.x("delete from public.reservations")
        db.as_role("anon")
        for _ in range(2):
            db.json1("select public.create_order(%s::jsonb)",
                     (json.dumps({"items": [{"id": "dish_rice", "qty": 1}]}),))
        db.json1("select public.create_reservation(%s::jsonb)", (json.dumps({
            "name": "Hanaa", "phone": "01012345678", "people": 2, "date": SOON, "time": "20:30"}),))
        db.as_role("authenticated", ADMIN_UID)
        data = db.json1("select public.admin_overview()")
        c = data["counts"]
        eq(c["orders"], 2)
        eq(c["ordersNew"], 2)
        eq(c["reservations"], 1)
        eq(c["reservationsPending"], 1)
        eq(c["menu"], db.scalar("select count(*) from public.menu_items"))
        eq(c["reviews"], 12)
        eq(c["gallery"], 6)
        eq(float(c["ratingAverage"]), float(db.scalar("select round(avg(stars)::numeric,1) from public.reviews where published")))
        assert len(data["recentOrders"]) == 2
        assert data["settings"]["ordering"]["mode"] == "both"
        assert len(data["recentAudit"]) > 0, "the log is not empty"
        db.x("update public.orders set status = 'done'")
        data = db.json1("select public.admin_overview()")
        eq(data["counts"]["ordersNew"], 0, "a status change moves the number")

    def the_log_records_who_changed_what():
        db.as_role("authenticated", ADMIN_UID)
        db.x("insert into public.gallery (id, image) values ('img_logtest','assets/img/hero.jpg')")
        row = db.rows("select actor_email, action, detail from public.audit_log "
                      "where action = 'gallery.insert' order by id desc limit 1")
        assert row, "no audit row"
        eq(row[0][0], "hanaa@yeg3alo3amer.com")
        eq(row[0][1], "gallery.insert")
        eq(row[0][2], "img_logtest")
        db.x("delete from public.gallery where id = 'img_logtest'")
        row = db.rows("select action from public.audit_log where action = 'gallery.delete' order by id desc limit 1")
        assert row, "delete was not logged"

    def backup_covers_every_table():
        db.as_role("authenticated", ADMIN_UID)
        dump = db.json1("select public.admin_backup()")
        for key in ["settings", "categories", "menu", "offers", "reviews", "gallery", "orders", "reservations", "audit"]:
            assert key in dump, f"{key} missing from backup"
        eq(len(dump["menu"]), db.scalar("select count(*) from public.menu_items"))
        eq(len(dump["orders"]), db.scalar("select count(*) from public.orders"))

    for name, fn in [
        ("a signed-in user who is not on the allowlist gets nothing extra", lambda: a_signed_in_stranger_gets_nothing_extra()),
        ("the admin can create, edit and delete content", the_admin_can_run_the_dashboard),
        ("the admin can see orders and move them through their statuses", admin_sees_and_moves_orders),
        ("dashboard numbers are counted from rows", overview_numbers_are_counted_from_rows),
        ("the change log records the actor and the row", the_log_records_who_changed_what),
        ("the backup export covers every table", backup_covers_every_table),
    ]:
        check(name, fn)

    print("\n== constraints ==")

    def constraints_hold():
        db.as_super()
        raises(lambda: db.x("insert into public.menu_items (category_id, price, ar, en) values ('grills', -1, 'x', 'y')"),
               sqlstate="23514", label="negative price")
        raises(lambda: db.x("insert into public.menu_items (category_id, price, ar, en) values ('nope', 1, 'x', 'y')"),
               sqlstate="23503", label="unknown category")
        raises(lambda: db.x("insert into public.menu_items (category_id, price, ar, en) values ('grills', 1, '', 'y')"),
               sqlstate="23514", label="empty arabic name")
        raises(lambda: db.x("insert into public.menu_items (category_id, price, ar, en) values ('grills', 1, %s, 'y')",
                            ("x" * 121,)), sqlstate="23514", label="over-long name")
        raises(lambda: db.x("insert into public.menu_items (id, category_id, price, ar, en) values ('dish_kofta','grills',1,'x','y')"),
               sqlstate="23505", label="duplicate id")
        raises(lambda: db.x("insert into public.reviews (stars, name_ar, name_en, text_ar, text_en) values (0,'a','b','c','d')"),
               sqlstate="23514", label="zero stars")
        raises(lambda: db.x("insert into public.reviews (stars, name_ar, name_en, text_ar, text_en) values (6,'a','b','c','d')"),
               sqlstate="23514", label="six stars")
        raises(lambda: db.x("insert into public.offers (ar, en, price, items_ar) values ('a','b',1,'[1,2]'::jsonb)"),
               sqlstate="23514", label="offer items must be strings")
        raises(lambda: db.x("insert into public.offers (ar, en, price, starts_at, ends_at) values ('a','b',1,current_date,current_date - 1)"),
               sqlstate="23514", label="offer ends before it starts")
        raises(lambda: db.x("insert into public.site_settings (id) values (false)"), label="second settings row")
        raises(lambda: db.x("insert into public.orders (items, total) values ('[]'::jsonb, 0)"),
               sqlstate="23514", label="order with no lines")
        raises(lambda: db.x("insert into public.reservations (name, phone, people, date, time) values ('ab','01012345678',2,current_date,'8pm')"),
               sqlstate="23514", label="reservation time format")

    def deleting_a_category_is_refused_while_dishes_use_it():
        db.as_super()
        raises(lambda: db.x("delete from public.menu_categories where id = 'grills'"),
               sqlstate="23503", label="category delete")

    def updated_at_moves_on_every_edit():
        db.as_super()
        before = db.scalar("select updated_at from public.menu_items where id = 'dish_rice'")
        db.x("update public.menu_items set price = 46 where id = 'dish_rice'")
        after = db.scalar("select updated_at from public.menu_items where id = 'dish_rice'")
        assert after > before, f"updated_at did not move ({before} -> {after})"
        db.x("update public.menu_items set price = 45 where id = 'dish_rice'")

    for name, fn in [
        ("the schema rejects bad prices, names, stars and dates", constraints_hold),
        ("a category with dishes cannot be deleted", deleting_a_category_is_refused_while_dishes_use_it),
        ("updated_at moves on every edit", updated_at_moves_on_every_edit),
    ]:
        check(name, fn)

    print("\n== the operating mode switch ==")

    def mode_round_trip():
        for mode in ("order", "reserve", "both"):
            db.as_role("authenticated", ADMIN_UID)
            db.x("update public.site_settings set data = jsonb_set(data, '{ordering,mode}', %s::jsonb)",
                 (json.dumps(mode),))
            db.as_role("anon")
            eq(db.json1("select public.site_snapshot()")["settings"]["ordering"]["mode"], mode)
        db.as_role("authenticated", ADMIN_UID)
        raises(lambda: db.x("update public.site_settings set data = jsonb_set(data, '{ordering,mode}', '\"nonsense\"')"),
               sqlstate="23514", label="invalid mode")
        db.x("update public.site_settings set data = jsonb_set(data, '{ordering,mode}', '\"both\"')")

    check("the three modes save, publish and reject anything else", mode_round_trip)

    print("\n== publish ==")

    def an_admin_edit_reaches_the_public_site_at_once():
        db.as_role("authenticated", ADMIN_UID)
        db.x("update public.menu_items set price = 999 where id = 'dish_kunafa'")
        db.as_role("anon")
        snap = db.json1("select public.site_snapshot()")
        kunafa = [m for m in snap["menu"] if m["id"] == "dish_kunafa"][0]
        eq(float(kunafa["price"]), 999.0, "the visitor sees the new price immediately")
        db.as_role("authenticated", ADMIN_UID)
        db.x("update public.menu_items set price = 75 where id = 'dish_kunafa'")

    check("an admin save shows on the public site with no deploy", an_admin_edit_reaches_the_public_site_at_once)

    print(f"\n{len(passed)} passed, {len(failed)} failed")
    if failed:
        for name, why in failed:
            print(f"  - {name}: {why}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
