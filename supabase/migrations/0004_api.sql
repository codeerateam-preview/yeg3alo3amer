-- ===========================================================================
-- 0004_api.sql — the functions the browser calls.
--
-- PostgREST exposes each of these at /rest/v1/rpc/<name>. They are the only
-- way a visitor can cause a write, so all of the intake rules live here:
-- the price of an order line comes from the menu table, never from the request.
-- ===========================================================================

-- The settings object exactly as the page and the dashboard read it.
create or replace function public.settings_payload()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(
    (select s.data || jsonb_build_object(
              'ordering', coalesce(s.data->'ordering', '{}'::jsonb)
                          || jsonb_build_object('mode', coalesce(s.ordering_mode, 'both')))
       from public.site_settings s where s.id),
    jsonb_build_object('ordering', jsonb_build_object('mode', 'both')));
$$;

-- Everything the public page renders, in one round trip.
-- Booleans go out as 1/0 because the page's renderer has always read them that way.
create or replace function public.site_snapshot()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'settings', public.settings_payload(),
    'categories', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'ar', c.ar, 'en', c.en, 'sort', c.sort)
                       order by c.sort, c.id)
      from public.menu_categories c where not c.hidden), '[]'::jsonb),
    'menu', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', m.id, 'category_id', m.category_id, 'price', m.price,
               'ar', m.ar, 'en', m.en, 'desc_ar', m.desc_ar, 'desc_en', m.desc_en,
               'image', m.image, 'available', case when m.available then 1 else 0 end,
               'sort', m.sort) order by m.sort, m.id)
      from public.menu_items m where not m.hidden), '[]'::jsonb),
    'offers', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', o.id, 'ar', o.ar, 'en', o.en, 'people_ar', o.people_ar, 'people_en', o.people_en,
               'desc_ar', o.desc_ar, 'desc_en', o.desc_en, 'items_ar', o.items_ar, 'items_en', o.items_en,
               'price', o.price, 'image', o.image,
               'featured', case when o.featured then 1 else 0 end, 'sort', o.sort)
             order by o.sort, o.id)
      from public.offers o
      where o.active
        and (o.starts_at is null or o.starts_at <= current_date)
        and (o.ends_at   is null or o.ends_at   >= current_date)), '[]'::jsonb),
    'reviews', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', r.id, 'date', r.date, 'stars', r.stars,
               'name_ar', r.name_ar, 'name_en', r.name_en,
               'text_ar', r.text_ar, 'text_en', r.text_en)
             order by r.date desc, r.sort)
      from public.reviews r where r.published), '[]'::jsonb),
    'gallery', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', g.id, 'image', g.image,
               'caption_ar', g.caption_ar, 'caption_en', g.caption_en,
               'alt_ar', g.alt_ar, 'alt_en', g.alt_en)
             order by g.sort, g.id)
      from public.gallery g where g.visible), '[]'::jsonb),
    'generatedAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
  );
$$;

-- ---------------------------------------------------------------------------
-- create_order — a visitor's order.
-- The client sends item ids and quantities. Prices are looked up here, so a
-- crafted request cannot buy a mixed grill for one pound.
-- ---------------------------------------------------------------------------
create or replace function public.create_order(p jsonb)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_mode      text;
  v_record    boolean;
  v_items     jsonb := '[]'::jsonb;
  v_total     numeric := 0;
  v_line      numeric;
  v_price     numeric;
  v_qty       integer;
  v_name      text;
  v_phone     text;
  v_note      text;
  v_count     integer;
  v_id        text;
  v_kind      text;
  r           record;
begin
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'the request body must be a JSON object' using errcode = '22023';
  end if;

  select coalesce(s.ordering_mode, 'both'),
         coalesce((s.data #>> '{ordering,recordOrders}')::boolean, true)
    into v_mode, v_record
    from public.site_settings s where s.id;
  if v_mode is null then
    v_mode := 'both'; v_record := true;
  end if;

  if v_mode = 'reserve' then
    raise exception 'ordering is closed right now' using errcode = 'P0001', detail = 'mode_reserve_only';
  end if;

  if jsonb_typeof(p->'items') is distinct from 'array' then
    raise exception 'items must be an array' using errcode = '22023';
  end if;
  if jsonb_array_length(p->'items') = 0 then
    raise exception 'an order needs at least one item' using errcode = '22023';
  end if;
  if jsonb_array_length(p->'items') > 40 then
    raise exception 'an order cannot hold more than 40 lines' using errcode = '22023';
  end if;

  for r in select value as it from jsonb_array_elements(p->'items')
  loop
    if jsonb_typeof(r.it) <> 'object' then
      raise exception 'each order line must be an object' using errcode = '22023';
    end if;

    v_qty := null;
    begin
      v_qty := (r.it->>'qty')::integer;
    exception when others then
      raise exception 'quantity must be a whole number' using errcode = '22023';
    end;
    if v_qty is null or v_qty < 1 or v_qty > 99 then
      raise exception 'quantity must be between 1 and 99' using errcode = '22023';
    end if;

    v_kind := case when r.it->>'kind' = 'offer' then 'offer' else 'item' end;
    v_price := null;

    if v_kind = 'offer' then
      select o.price, o.ar into v_price, v_name
        from public.offers o
       where o.id = (r.it->>'id') and o.active
         and (o.starts_at is null or o.starts_at <= current_date)
         and (o.ends_at   is null or o.ends_at   >= current_date);
    else
      select m.price, m.ar into v_price, v_name
        from public.menu_items m
       where m.id = (r.it->>'id') and not m.hidden and m.available;
    end if;

    if not found then
      raise exception 'that % is not available right now', v_kind
        using errcode = 'P0001', detail = 'unavailable_item';
    end if;

    v_line  := round(v_price * v_qty, 2);
    v_total := v_total + v_line;
    v_items := v_items || jsonb_build_object(
      'id', r.it->>'id', 'name', v_name, 'qty', v_qty,
      'price', v_price, 'line', v_line, 'kind', v_kind);
  end loop;

  v_phone := left(btrim(coalesce(p->>'phone', '')), 30);
  if v_phone <> '' and v_phone !~ '^[+0-9 ()-]{6,20}$' then
    raise exception 'that phone number does not look right' using errcode = '22023';
  end if;

  -- A flood stop, far above any real dinner service: it exists so a script
  -- cannot fill the table, not to police a busy night.
  select count(*) into v_count
    from public.orders o
   where o.created_at > now() - interval '1 hour';
  if v_count >= 300 then
    raise exception 'the restaurant is not taking orders right now, please call'
      using errcode = 'P0001', detail = 'flood_stop';
  end if;

  if v_phone <> '' then
    select count(*) into v_count
      from public.orders o
     where o.phone = v_phone and o.created_at > now() - interval '10 minutes';
    if v_count >= 6 then
      raise exception 'too many orders from this number, please try again later'
        using errcode = 'P0001', detail = 'rate_limited';
    end if;
  end if;

  v_note := left(btrim(coalesce(p->>'note', '')), 500);

  if not v_record then
    return jsonb_build_object(
      'id', null, 'total', v_total, 'status', 'not_recorded', 'recorded', false,
      'note', 'The restaurant has not confirmed this order yet.');
  end if;

  insert into public.orders (mode, customer_name, phone, items, total, note, status, channel)
  values ('order', left(btrim(coalesce(p->>'name', '')), 80), v_phone, v_items, v_total, v_note, 'new', 'whatsapp')
  returning id into v_id;

  return jsonb_build_object(
    'id', v_id, 'total', v_total, 'status', 'new', 'recorded', true,
    'note', 'The restaurant has not confirmed this order yet.');
end;
$$;

-- ---------------------------------------------------------------------------
-- create_reservation — a visitor's table request.
-- ---------------------------------------------------------------------------
create or replace function public.create_reservation(p jsonb)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_mode   text;
  v_name   text;
  v_phone  text;
  v_people integer;
  v_date   date;
  v_time   text;
  v_note   text;
  v_count  integer;
  v_id     text;
begin
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'the request body must be a JSON object' using errcode = '22023';
  end if;

  select coalesce(s.ordering_mode, 'both') into v_mode
    from public.site_settings s where s.id;
  if v_mode is null then v_mode := 'both'; end if;

  if v_mode = 'order' then
    raise exception 'reservations are closed right now' using errcode = 'P0001', detail = 'mode_order_only';
  end if;

  v_name := left(btrim(coalesce(p->>'name', '')), 80);
  if length(v_name) < 2 then
    raise exception 'please give a name for the booking' using errcode = '22023';
  end if;

  v_phone := left(btrim(coalesce(p->>'phone', '')), 20);
  if v_phone !~ '^[+0-9 ()-]{6,20}$' then
    raise exception 'that phone number does not look right' using errcode = '22023';
  end if;

  begin
    v_people := (p->>'people')::integer;
  exception when others then
    raise exception 'party size must be a whole number' using errcode = '22023';
  end;
  if v_people is null or v_people < 1 or v_people > 40 then
    raise exception 'party size must be between 1 and 40' using errcode = '22023';
  end if;

  if (p->>'date') is null or (p->>'date') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    raise exception 'a booking needs a date as YYYY-MM-DD' using errcode = '22023';
  end if;
  begin
    v_date := (p->>'date')::date;
  exception when others then
    raise exception 'that date does not exist' using errcode = '22023';
  end;
  if v_date < current_date then
    raise exception 'that date has already passed' using errcode = '22023';
  end if;
  if v_date > current_date + 90 then
    raise exception 'bookings open 90 days ahead' using errcode = '22023';
  end if;

  v_time := coalesce(p->>'time', '');
  if v_time !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
    raise exception 'a booking needs a time as HH:MM' using errcode = '22023';
  end if;

  v_note := left(btrim(coalesce(p->>'note', '')), 500);

  select count(*) into v_count
    from public.reservations r
   where r.created_at > now() - interval '1 hour';
  if v_count >= 150 then
    raise exception 'the restaurant is not taking bookings right now, please call'
      using errcode = 'P0001', detail = 'flood_stop';
  end if;

  select count(*) into v_count
    from public.reservations r
   where r.phone = v_phone and r.created_at > now() - interval '1 hour';
  if v_count >= 3 then
    raise exception 'too many bookings from this number, please call the restaurant'
      using errcode = 'P0001', detail = 'rate_limited';
  end if;

  insert into public.reservations (name, phone, people, date, time, note, status)
  values (v_name, v_phone, v_people, v_date, v_time, v_note, 'pending')
  returning id into v_id;

  return jsonb_build_object(
    'id', v_id, 'status', 'pending', 'recorded', true,
    'note', 'The restaurant has not confirmed this booking yet.');
end;
$$;

-- ---------------------------------------------------------------------------
-- admin_overview — the dashboard's numbers, counted from rows, never invented.
-- ---------------------------------------------------------------------------
create or replace function public.admin_overview()
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare v jsonb;
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'counts', jsonb_build_object(
      'menu',                (select count(*) from public.menu_items),
      'offers',              (select count(*) from public.offers where active),
      'reviews',             (select count(*) from public.reviews),
      'reviewsPublished',    (select count(*) from public.reviews where published),
      'ratingAverage',       (select round(avg(r.stars)::numeric, 1) from public.reviews r where r.published),
      'orders',              (select count(*) from public.orders),
      'ordersNew',           (select count(*) from public.orders where status = 'new'),
      'reservations',        (select count(*) from public.reservations),
      'reservationsPending', (select count(*) from public.reservations where status = 'pending'),
      'gallery',             (select count(*) from public.gallery)
    ),
    'settings', public.settings_payload(),
    'recentOrders', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', t.id, 'created_at', t.created_at, 'total', t.total,
               'status', t.status, 'items', t.items)
             order by t.created_at desc)
      from (select o.id, o.created_at, o.total, o.status, o.items
              from public.orders o order by o.created_at desc limit 5) t), '[]'::jsonb),
    'recentReservations', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', t.id, 'created_at', t.created_at, 'name', t.name,
               'people', t.people, 'date', t.date, 'time', t.time, 'status', t.status)
             order by t.created_at desc)
      from (select r.id, r.created_at, r.name, r.people, r.date, r.time, r.status
              from public.reservations r order by r.created_at desc limit 5) t), '[]'::jsonb),
    'recentAudit', coalesce((
      select jsonb_agg(jsonb_build_object(
               'ts', a.ts, 'actor', coalesce(a.actor_email, 'visitor'),
               'action', a.action, 'detail', a.detail)
             order by a.ts desc, a.id desc)
      from (select * from public.audit_log order by ts desc, id desc limit 8) a), '[]'::jsonb),
    'generatedAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
  ) into v;

  return v;
end;
$$;

-- ---------------------------------------------------------------------------
-- admin_backup — a full JSON snapshot, for the dashboard's download button.
-- ---------------------------------------------------------------------------
create or replace function public.admin_backup()
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'exportedAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'settings',     public.settings_payload(),
    'categories',   (select coalesce(jsonb_agg(to_jsonb(t) order by t.sort, t.id), '[]'::jsonb) from public.menu_categories t),
    'menu',         (select coalesce(jsonb_agg(to_jsonb(t) order by t.sort, t.id), '[]'::jsonb) from public.menu_items t),
    'offers',       (select coalesce(jsonb_agg(to_jsonb(t) order by t.sort, t.id), '[]'::jsonb) from public.offers t),
    'reviews',      (select coalesce(jsonb_agg(to_jsonb(t) order by t.date desc, t.sort), '[]'::jsonb) from public.reviews t),
    'gallery',      (select coalesce(jsonb_agg(to_jsonb(t) order by t.sort, t.id), '[]'::jsonb) from public.gallery t),
    'orders',       (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc), '[]'::jsonb) from public.orders t),
    'reservations', (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc), '[]'::jsonb) from public.reservations t),
    'audit',        (select coalesce(jsonb_agg(to_jsonb(t) order by t.ts desc, t.id desc), '[]'::jsonb) from public.audit_log t)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Who may call what.
-- ---------------------------------------------------------------------------
revoke all on function public.settings_payload()      from public, anon, authenticated;
revoke all on function public.site_snapshot()         from public;
revoke all on function public.create_order(jsonb)     from public;
revoke all on function public.create_reservation(jsonb) from public;
revoke all on function public.admin_overview()        from public;
revoke all on function public.admin_backup()          from public;
revoke all on function public.is_admin()              from public;

grant execute on function public.site_snapshot()          to anon, authenticated;
grant execute on function public.create_order(jsonb)      to anon, authenticated;
grant execute on function public.create_reservation(jsonb) to anon, authenticated;
grant execute on function public.is_admin()               to anon, authenticated;
grant execute on function public.admin_overview()         to authenticated;
grant execute on function public.admin_backup()           to authenticated;
