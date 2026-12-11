-- ===========================================================================
-- 0003_rls.sql — row level security and table grants.
--
-- The browser holds only the public anon key, so RLS is the whole of the
-- authorization story for reads and for admin writes:
--   * a visitor (anon) reads published rows only
--   * a visitor never reads orders or reservations, not even their own row
--   * a signed-in non-admin gets exactly what a visitor gets
--   * an admin gets full content access plus the order and reservation lists
-- ===========================================================================

alter table public.menu_categories enable row level security;
alter table public.menu_items      enable row level security;
alter table public.offers          enable row level security;
alter table public.reviews         enable row level security;
alter table public.gallery         enable row level security;
alter table public.site_settings   enable row level security;
alter table public.orders          enable row level security;
alter table public.reservations    enable row level security;
alter table public.admins          enable row level security;
alter table public.audit_log       enable row level security;

-- ---------- published reads ----------
drop policy if exists menu_categories_public_read on public.menu_categories;
create policy menu_categories_public_read on public.menu_categories
  for select to anon, authenticated using (not hidden);

drop policy if exists menu_items_public_read on public.menu_items;
create policy menu_items_public_read on public.menu_items
  for select to anon, authenticated using (not hidden);

-- An offer is live only inside its own dates, so a scheduled offer stays hidden
-- until the day it starts and disappears the day after it ends.
drop policy if exists offers_public_read on public.offers;
create policy offers_public_read on public.offers
  for select to anon, authenticated
  using (active and (starts_at is null or starts_at <= current_date)
                 and (ends_at   is null or ends_at   >= current_date));

drop policy if exists reviews_public_read on public.reviews;
create policy reviews_public_read on public.reviews
  for select to anon, authenticated using (published);

drop policy if exists gallery_public_read on public.gallery;
create policy gallery_public_read on public.gallery
  for select to anon, authenticated using (visible);

-- Settings are the shop's public face: address, hours, phone, mode.
drop policy if exists site_settings_public_read on public.site_settings;
create policy site_settings_public_read on public.site_settings
  for select to anon, authenticated using (true);

-- ---------- admin writes ----------
do $$
declare t text;
begin
  foreach t in array array['menu_categories','menu_items','offers','reviews','gallery','site_settings']
  loop
    execute format('drop policy if exists %I_admin_all on public.%I', t, t);
    execute format(
      'create policy %I_admin_all on public.%I for all to authenticated
         using (public.is_admin()) with check (public.is_admin())', t, t);
  end loop;
end $$;

-- ---------- orders and reservations ----------
-- No policy for anon: a visitor cannot read, change or delete any order.
-- Rows are created only by the two SECURITY DEFINER intake functions.
do $$
declare t text;
begin
  foreach t in array array['orders','reservations']
  loop
    execute format('drop policy if exists %I_admin_read on public.%I', t, t);
    execute format('create policy %I_admin_read on public.%I for select to authenticated using (public.is_admin())', t, t);
    execute format('drop policy if exists %I_admin_update on public.%I', t, t);
    execute format('create policy %I_admin_update on public.%I for update to authenticated
                      using (public.is_admin()) with check (public.is_admin())', t, t);
    execute format('drop policy if exists %I_admin_delete on public.%I', t, t);
    execute format('create policy %I_admin_delete on public.%I for delete to authenticated using (public.is_admin())', t, t);
  end loop;
end $$;

-- ---------- allowlist and log ----------
drop policy if exists admins_read_self on public.admins;
create policy admins_read_self on public.admins
  for select to authenticated using (user_id = auth.uid());

drop policy if exists audit_admin_read on public.audit_log;
create policy audit_admin_read on public.audit_log
  for select to authenticated using (public.is_admin());

-- ---------- grants ----------
-- RLS filters rows; a grant decides whether the role may touch the table at all.
grant usage on schema public to anon, authenticated;

grant select on public.menu_categories, public.menu_items, public.offers,
               public.reviews, public.gallery, public.site_settings
  to anon, authenticated;

grant insert, update, delete on public.menu_categories, public.menu_items, public.offers,
                                 public.reviews, public.gallery, public.site_settings
  to authenticated;

grant select, update, delete on public.orders, public.reservations to authenticated;
grant select on public.admins, public.audit_log to authenticated;

-- Nothing for anon on intake, allowlist or log.
revoke all on public.orders, public.reservations, public.admins, public.audit_log from anon;

-- The service role is the server-side key and is never shipped to a browser.
grant all on public.menu_categories, public.menu_items, public.offers, public.reviews,
             public.gallery, public.site_settings, public.orders, public.reservations,
             public.admins, public.audit_log
  to service_role;
grant usage, select on all sequences in schema public to service_role;
