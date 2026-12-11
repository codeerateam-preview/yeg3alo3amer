-- ===========================================================================
-- 0000_helpers.sql — shared validation helpers.
-- Every function pins search_path and qualifies names, so nothing here can be
-- hijacked by a schema placed earlier on the caller's path.
-- ===========================================================================

-- gen_random_uuid() is core since Postgres 13, so no extension is needed.
-- (pgcrypto is still available on Supabase if one is ever wanted.)

-- A jsonb value that must be an array of short strings, e.g. an offer's item list.
create or replace function public.is_text_array(j jsonb, max_items integer, max_len integer)
returns boolean
language sql immutable
set search_path = ''
as $$
  select coalesce(
    jsonb_typeof(j) = 'array'
    and jsonb_array_length(j) <= max_items
    and not exists (
      select 1
      from jsonb_array_elements(j) as e
      where jsonb_typeof(e) <> 'string'
         or length(e #>> '{}') > max_len
    ), false);
$$;

-- A stored order's item list: an array of {id,name,qty,price,line,kind}.
create or replace function public.is_order_items(j jsonb)
returns boolean
language sql immutable
set search_path = ''
as $$
  select coalesce(
    jsonb_typeof(j) = 'array'
    and jsonb_array_length(j) between 1 and 40
    and not exists (
      select 1
      from jsonb_array_elements(j) as e
      where jsonb_typeof(e) <> 'object'
         or jsonb_typeof(e->'id')   is distinct from 'string'
         or jsonb_typeof(e->'name') is distinct from 'string'
         or jsonb_typeof(e->'qty')  is distinct from 'number'
         or jsonb_typeof(e->'price') is distinct from 'number'
         or length(e->>'id') > 60
         or length(e->>'name') > 120
         or (e->>'qty')::numeric < 1 or (e->>'qty')::numeric > 99
         or (e->>'price')::numeric < 0
         or (e->>'kind') not in ('item','offer')
    ), false);
$$;

-- One timestamp trigger for every table that has updated_at.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
