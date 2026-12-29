-- =====================================================================
-- Public Citizen Birth Certificate Applications (SR GramTech)
-- STRICT PRIVACY: `anon` can INSERT only (zero SELECT/UPDATE/DELETE!)
-- Authenticated GP staff can SELECT; writers UPDATE; admins DELETE.
-- =====================================================================

create table if not exists public.birth_applications (
  id uuid primary key default gen_random_uuid(),
  ref_no text not null unique,
  form_type text not null check (form_type in ('digital_cert', 'add_baby_name')),
  applicant_name text not null,
  subject_name text not null,
  mobile text not null default '',
  status text not null default 'submitted' check (status in ('submitted', 'verified', 'issued', 'rejected')),
  payload jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

create index if not exists idx_birth_apps_created_at on public.birth_applications(created_at desc);
create index if not exists idx_birth_apps_status on public.birth_applications(status);

drop trigger if exists trg_birth_apps_audit on public.birth_applications;
create trigger trg_birth_apps_audit before update on public.birth_applications
  for each row execute function private.touch_audit_fields();

alter table public.birth_applications enable row level security;

-- Lock down permissions explicitly
revoke all on table public.birth_applications from public, anon;
grant insert on table public.birth_applications to anon;
grant select, insert, update, delete on table public.birth_applications to authenticated;

-- Public (unauthenticated) citizens can SUBMIT a new application ONLY (cannot read anyone's data!)
drop policy if exists "public submit birth application" on public.birth_applications;
create policy "public submit birth application" on public.birth_applications
  for insert to anon
  with check (
    status = 'submitted'
    and char_length(trim(applicant_name)) > 0
    and char_length(trim(subject_name)) > 0
    and form_type in ('digital_cert', 'add_baby_name')
  );

-- Authenticated staff policies
drop policy if exists "staff read birth applications" on public.birth_applications;
create policy "staff read birth applications" on public.birth_applications
  for select to authenticated
  using ((select private.is_authorized_reader()));

drop policy if exists "staff insert birth applications" on public.birth_applications;
create policy "staff insert birth applications" on public.birth_applications
  for insert to authenticated
  with check ((select private.is_authorized_writer()));

drop policy if exists "staff update birth applications" on public.birth_applications;
create policy "staff update birth applications" on public.birth_applications
  for update to authenticated
  using ((select private.is_authorized_writer()))
  with check ((select private.is_authorized_writer()));

drop policy if exists "admin delete birth applications" on public.birth_applications;
create policy "admin delete birth applications" on public.birth_applications
  for delete to authenticated
  using ((select private.is_admin()));
