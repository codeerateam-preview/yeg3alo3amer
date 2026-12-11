-- ===========================================================================
-- 0002_auth.sql — who is an admin, and the change log.
--
-- Passwords never appear in this repo or in the browser. Supabase Auth (GoTrue)
-- stores the bcrypt hash of the admin password and issues the JWT that every
-- admin request carries. This file only answers "is this JWT an admin?" and
-- "who changed what?".
-- ===========================================================================

-- The allowlist. A row here is the only thing that makes a logged-in user an admin.
create table if not exists public.admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text not null check (length(email) between 3 and 160),
  created_at timestamptz not null default now()
);

create table if not exists public.audit_log (
  id          bigint generated always as identity primary key,
  ts          timestamptz not null default now(),
  actor       uuid,
  actor_email text,
  action      text not null check (length(action) between 1 and 80),
  detail      text not null default '' check (length(detail) <= 500)
);

create index if not exists audit_log_ts_idx on public.audit_log (ts desc);

-- True only for a signed-in user listed in public.admins.
-- SECURITY DEFINER so it can read the allowlist without granting read on it.
create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid());
$$;

-- Every content and intake write leaves a line here. Runs as the table owner so
-- the request never needs INSERT rights on the log itself.
create or replace function public.audit_change()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_email text;
  v_detail text;
begin
  select a.email into v_email from public.admins a where a.user_id = v_actor;

  if tg_op = 'DELETE' then
    v_detail := coalesce(old.id::text, '');
  elsif tg_op = 'UPDATE' and to_jsonb(new) ? 'status' and (to_jsonb(old)->>'status') is distinct from (to_jsonb(new)->>'status') then
    v_detail := coalesce(new.id::text, '') || ' -> ' || coalesce(new.status, '');
  else
    v_detail := coalesce(new.id::text, '');
  end if;

  insert into public.audit_log (actor, actor_email, action, detail)
  values (v_actor, v_email, lower(tg_table_name) || '.' || lower(tg_op), v_detail);

  return null;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['menu_categories','menu_items','offers','reviews','gallery','site_settings','orders','reservations']
  loop
    execute format('drop trigger if exists %I_audit on public.%I', t, t);
    execute format(
      'create trigger %I_audit after insert or update or delete on public.%I for each row execute function public.audit_change()',
      t, t);
  end loop;
end $$;
