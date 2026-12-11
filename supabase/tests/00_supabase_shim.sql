-- ===========================================================================
-- 00_supabase_shim.sql — LOCAL TESTING ONLY. Never run this against a real
-- Supabase project; there, these roles and the auth schema already exist.
--
-- It recreates the handful of things the migrations rely on:
--   * the anon / authenticated / service_role roles
--   * auth.users
--   * auth.uid(), which PostgREST satisfies from the request.jwt.claims setting
-- ===========================================================================

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin noinherit bypassrls;
  end if;
end $$;

create schema if not exists auth;

create table if not exists auth.users (
  id                 uuid primary key default gen_random_uuid(),
  email              text unique,
  encrypted_password text,
  created_at         timestamptz not null default now()
);

-- Same contract as Supabase: read the sub/role out of the JWT claims that
-- PostgREST puts in a GUC for the duration of the request.
create or replace function auth.uid()
returns uuid
language sql stable
as $$
  select nullif(coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb) ->> 'sub'
  ), '')::uuid;
$$;

create or replace function auth.role()
returns text
language sql stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb) ->> 'role',
    'anon');
$$;

create or replace function auth.jwt()
returns jsonb
language sql stable
as $$
  select coalesce((nullif(current_setting('request.jwt.claims', true), '')::jsonb), '{}'::jsonb);
$$;

grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid(), auth.role(), auth.jwt() to anon, authenticated, service_role;
