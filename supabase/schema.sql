-- =====================================================================
-- SR GramTech — Gram Panchayat Loni (Namuna No. 8 | Namuna No. 9)
-- Hardened Supabase Postgres Schema + Strict Row Level Security (RLS)
-- =====================================================================

-- Non-exposed private schema for SECURITY DEFINER helpers
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

-- 1. Authorized users & roles table (ONLY active rows listed here can access data)
create table if not exists public.app_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  display_name text not null default '',
  role text not null default 'operator' check (role in ('admin', 'operator', 'viewer')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. GP Metadata (single row)
create table if not exists public.gp_meta (
  id integer primary key default 1 check (id = 1),
  meta jsonb not null default '{}'::jsonb,
  anomalies jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

-- 3. Namuna No. 8 (Tax Assessment Register)
create table if not exists public.namuna8 (
  id text primary key,
  sr_no integer not null default 0,
  prop_no text not null default '',
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
create index if not exists idx_namuna8_sr_no on public.namuna8(sr_no);
create index if not exists idx_namuna8_prop_no on public.namuna8(prop_no);

-- 4. Namuna No. 9 (Demand, Collection, Rebate & Balance Register)
create table if not exists public.namuna9 (
  id text primary key,
  sr_no integer not null default 0,
  prop_no text not null default '',
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
create index if not exists idx_namuna9_sr_no on public.namuna9(sr_no);
create index if not exists idx_namuna9_prop_no on public.namuna9(prop_no);

-- 5. Audit trigger function in private schema
create or replace function private.touch_audit_fields()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := (select auth.uid());
  return new;
end;
$$;

drop trigger if exists trg_gp_meta_audit on public.gp_meta;
create trigger trg_gp_meta_audit before insert or update on public.gp_meta
  for each row execute function private.touch_audit_fields();

drop trigger if exists trg_namuna8_audit on public.namuna8;
create trigger trg_namuna8_audit before insert or update on public.namuna8
  for each row execute function private.touch_audit_fields();

drop trigger if exists trg_namuna9_audit on public.namuna9;
create trigger trg_namuna9_audit before insert or update on public.namuna9
  for each row execute function private.touch_audit_fields();

-- 6. Role helper functions in private schema (not callable via Data API!)
create or replace function private.current_app_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select u.role
  from public.app_users u
  where u.user_id = (select auth.uid())
    and u.active = true
  limit 1;
$$;

create or replace function private.is_authorized_reader()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and private.current_app_role() in ('admin', 'operator', 'viewer');
$$;

create or replace function private.is_authorized_writer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and private.current_app_role() in ('admin', 'operator');
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and private.current_app_role() = 'admin';
$$;

revoke all on function private.touch_audit_fields() from public, anon, authenticated;
revoke all on function private.current_app_role() from public, anon;
revoke all on function private.is_authorized_reader() from public, anon;
revoke all on function private.is_authorized_writer() from public, anon;
revoke all on function private.is_admin() from public, anon;

grant execute on function private.current_app_role() to authenticated;
grant execute on function private.is_authorized_reader() to authenticated;
grant execute on function private.is_authorized_writer() to authenticated;
grant execute on function private.is_admin() to authenticated;

-- 7. Lock down all tables: ZERO anonymous access, explicit grants to authenticated
alter table public.app_users enable row level security;
alter table public.gp_meta   enable row level security;
alter table public.namuna8   enable row level security;
alter table public.namuna9   enable row level security;

revoke all on table public.app_users, public.gp_meta, public.namuna8, public.namuna9 from public, anon;
grant select, insert, update, delete on table public.app_users, public.gp_meta, public.namuna8, public.namuna9 to authenticated;

-- app_users policies (separate SELECT vs write policies to avoid overlap warnings)
drop policy if exists "users read own profile or admin" on public.app_users;
create policy "users read own profile or admin" on public.app_users
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

drop policy if exists "admins insert app_users" on public.app_users;
create policy "admins insert app_users" on public.app_users
  for insert to authenticated
  with check ((select private.is_admin()));

drop policy if exists "admins update app_users" on public.app_users;
create policy "admins update app_users" on public.app_users
  for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "admins delete app_users" on public.app_users;
create policy "admins delete app_users" on public.app_users
  for delete to authenticated
  using ((select private.is_admin()));

-- gp_meta policies
drop policy if exists "read gp_meta" on public.gp_meta;
create policy "read gp_meta" on public.gp_meta
  for select to authenticated
  using ((select private.is_authorized_reader()));

drop policy if exists "admin insert gp_meta" on public.gp_meta;
create policy "admin insert gp_meta" on public.gp_meta
  for insert to authenticated
  with check ((select private.is_admin()));

drop policy if exists "admin update gp_meta" on public.gp_meta;
create policy "admin update gp_meta" on public.gp_meta
  for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "admin delete gp_meta" on public.gp_meta;
create policy "admin delete gp_meta" on public.gp_meta
  for delete to authenticated
  using ((select private.is_admin()));

-- namuna8 policies
drop policy if exists "read namuna8" on public.namuna8;
create policy "read namuna8" on public.namuna8
  for select to authenticated
  using ((select private.is_authorized_reader()));

drop policy if exists "insert namuna8" on public.namuna8;
create policy "insert namuna8" on public.namuna8
  for insert to authenticated
  with check ((select private.is_authorized_writer()));

drop policy if exists "update namuna8" on public.namuna8;
create policy "update namuna8" on public.namuna8
  for update to authenticated
  using ((select private.is_authorized_writer()))
  with check ((select private.is_authorized_writer()));

drop policy if exists "delete namuna8" on public.namuna8;
create policy "delete namuna8" on public.namuna8
  for delete to authenticated
  using ((select private.is_admin()));

-- namuna9 policies
drop policy if exists "read namuna9" on public.namuna9;
create policy "read namuna9" on public.namuna9
  for select to authenticated
  using ((select private.is_authorized_reader()));

drop policy if exists "insert namuna9" on public.namuna9;
create policy "insert namuna9" on public.namuna9
  for insert to authenticated
  with check ((select private.is_authorized_writer()));

drop policy if exists "update namuna9" on public.namuna9;
create policy "update namuna9" on public.namuna9
  for update to authenticated
  using ((select private.is_authorized_writer()))
  with check ((select private.is_authorized_writer()));

drop policy if exists "delete namuna9" on public.namuna9;
create policy "delete namuna9" on public.namuna9
  for delete to authenticated
  using ((select private.is_admin()));
