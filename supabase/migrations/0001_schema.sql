-- ===========================================================================
-- 0001_schema.sql — the tables behind the site and the dashboard.
--
-- Rules the schema itself enforces, whatever client writes to it:
--   * prices and totals are numbers with a floor and a ceiling
--   * every bilingual field has a length limit
--   * statuses and the operating mode are closed lists
--   * an order cannot exist without at least one item line
--   * deleting a category cannot silently delete its dishes
-- ===========================================================================

-- ---------- menu ----------
create table if not exists public.menu_categories (
  id          text primary key default ('cat_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  ar          text not null check (length(btrim(ar)) between 1 and 80),
  en          text not null check (length(btrim(en)) between 1 and 80),
  sort        integer not null default 0 check (sort between 0 and 9999),
  hidden      boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.menu_items (
  id          text primary key default ('dish_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  category_id text not null references public.menu_categories(id) on update cascade on delete restrict,
  price       numeric(10,2) not null check (price >= 0 and price <= 100000),
  ar          text not null check (length(btrim(ar)) between 1 and 120),
  en          text not null check (length(btrim(en)) between 1 and 120),
  desc_ar     text not null default '' check (length(desc_ar) <= 400),
  desc_en     text not null default '' check (length(desc_en) <= 400),
  image       text not null default '' check (length(image) <= 500),
  available   boolean not null default true,
  hidden      boolean not null default false,
  sort        integer not null default 0 check (sort between 0 and 9999),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists menu_items_category_idx on public.menu_items (category_id);
create index if not exists menu_items_public_idx   on public.menu_items (sort, id) where not hidden;

-- ---------- offers ----------
create table if not exists public.offers (
  id          text primary key default ('off_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  ar          text not null check (length(btrim(ar)) between 1 and 120),
  en          text not null check (length(btrim(en)) between 1 and 120),
  people_ar   text not null default '' check (length(people_ar) <= 40),
  people_en   text not null default '' check (length(people_en) <= 40),
  desc_ar     text not null default '' check (length(desc_ar) <= 400),
  desc_en     text not null default '' check (length(desc_en) <= 400),
  items_ar    jsonb not null default '[]'::jsonb check (public.is_text_array(items_ar, 12, 80)),
  items_en    jsonb not null default '[]'::jsonb check (public.is_text_array(items_en, 12, 80)),
  price       numeric(10,2) not null check (price >= 0 and price <= 100000),
  image       text not null default '' check (length(image) <= 500),
  featured    boolean not null default false,
  active      boolean not null default true,
  starts_at   date,
  ends_at     date,
  sort        integer not null default 0 check (sort between 0 and 9999),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint offers_dates_chk check (ends_at is null or starts_at is null or ends_at >= starts_at)
);

create index if not exists offers_active_idx on public.offers (sort, id) where active;

-- ---------- reviews ----------
create table if not exists public.reviews (
  id          text primary key default ('rev_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  date        date not null default current_date,
  stars       integer not null check (stars between 1 and 5),
  name_ar     text not null check (length(btrim(name_ar)) between 1 and 80),
  name_en     text not null check (length(btrim(name_en)) between 1 and 80),
  text_ar     text not null check (length(btrim(text_ar)) between 1 and 1200),
  text_en     text not null check (length(btrim(text_en)) between 1 and 1200),
  published   boolean not null default false,
  sort        integer not null default 0 check (sort between 0 and 9999),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists reviews_published_idx on public.reviews (date desc) where published;

-- ---------- gallery ----------
create table if not exists public.gallery (
  id          text primary key default ('img_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  image       text not null check (length(btrim(image)) between 1 and 500),
  caption_ar  text not null default '' check (length(caption_ar) <= 80),
  caption_en  text not null default '' check (length(caption_en) <= 80),
  alt_ar      text not null default '' check (length(alt_ar) <= 160),
  alt_en      text not null default '' check (length(alt_en) <= 160),
  visible     boolean not null default true,
  sort        integer not null default 0 check (sort between 0 and 9999),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------- site settings, including the operating mode ----------
-- One row, id = true. The mode is lifted out of the jsonb into a real column so
-- a database constraint, not the dashboard, decides which three values exist.
create table if not exists public.site_settings (
  id            boolean primary key default true check (id),
  data          jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  ordering_mode text generated always as (data #>> '{ordering,mode}') stored,
  updated_at    timestamptz not null default now(),
  constraint site_settings_mode_chk check (ordering_mode is null or ordering_mode in ('order', 'reserve', 'both'))
);

-- ---------- orders ----------
create table if not exists public.orders (
  id            text primary key default ('ord_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  created_at    timestamptz not null default now(),
  mode          text not null default 'order' check (mode in ('order', 'reserve')),
  customer_name text not null default '' check (length(customer_name) <= 80),
  phone         text not null default '' check (phone = '' or phone ~ '^[+0-9 ()-]{6,20}$'),
  items         jsonb not null check (public.is_order_items(items)),
  total         numeric(10,2) not null check (total >= 0 and total <= 1000000),
  note          text not null default '' check (length(note) <= 500),
  status        text not null default 'new' check (status in ('new','confirmed','preparing','done','cancelled')),
  channel       text not null default 'whatsapp' check (channel in ('whatsapp','site')),
  updated_at    timestamptz not null default now()
);

create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_phone_idx   on public.orders (phone, created_at desc) where phone <> '';
create index if not exists orders_status_idx  on public.orders (status) where status = 'new';

-- ---------- reservations ----------
create table if not exists public.reservations (
  id          text primary key default ('res_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  created_at  timestamptz not null default now(),
  name        text not null check (length(btrim(name)) between 2 and 80),
  phone       text not null check (phone ~ '^[+0-9 ()-]{6,20}$'),
  people      integer not null check (people between 1 and 40),
  date        date not null,
  time        text not null check (time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  note        text not null default '' check (length(note) <= 500),
  status      text not null default 'pending' check (status in ('pending','confirmed','seated','cancelled')),
  updated_at  timestamptz not null default now()
);

create index if not exists reservations_created_idx on public.reservations (created_at desc);
create index if not exists reservations_day_idx     on public.reservations (date, time);
create index if not exists reservations_phone_idx   on public.reservations (phone, created_at desc);

-- ---------- updated_at, everywhere it exists ----------
do $$
declare t text;
begin
  foreach t in array array['menu_categories','menu_items','offers','reviews','gallery','site_settings','orders','reservations']
  loop
    execute format('drop trigger if exists %I_touch on public.%I', t, t);
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;
end $$;
