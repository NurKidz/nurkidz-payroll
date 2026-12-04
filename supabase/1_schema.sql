-- NUR KIDZ Payroll — Supabase schema + RLS. Run once in Supabase → SQL Editor.
create extension if not exists "pgcrypto";

create table companies (
  id uuid primary key default gen_random_uuid(),
  name text not null, reg_no text, epf_no text, socso_no text, lhdn_e_no text, hrdf_no text,
  address text, logo_url text, jibble_url text default 'https://web.jibble.io/time-off/calendar',
  created_at timestamptz default now()
);
create table branches (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  name text not null, address text, unique (company_id, name)
);
-- One profile per login (Supabase Auth). role: 'admin' | 'user'.
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  company_id uuid not null references companies,
  role text not null default 'user' check (role in ('admin','user')),
  employee_id uuid, full_name text
);
create table employees (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies,
  branch_id uuid references branches,
  employee_code text not null,                       -- e.g. EMP220
  full_name text not null, email text, id_type text, id_number text, dob date, gender text, race text,
  nationality text, residential_status text, has_pr boolean default false, ability_status text,
  marital_status text, spouse_ability text, spouse_employment text,
  phone text, address1 text, address2 text, address3 text, city text, postcode text, state text,
  emergency_name text, emergency_phone text, emergency_relation text,
  payment_method text, bank_name text, bank_account_name text, bank_account_no text,
  position text, department text, start_date date, last_day date,   -- last_day null = active
  basic_salary numeric(12,2) not null default 0, salary_frequency text default 'Monthly',
  epf_no text, epf_contributing boolean default true, epf_employee_rate numeric(5,4) default 0.11,
  epf_vol_employee_rate numeric(5,4) default 0, epf_vol_employer_rate numeric(5,4) default 0,
  pcb_no text, pcb_borne_by_employer boolean default false,
  socso_category text default 'CAT1' check (socso_category in ('CAT1','CAT2','NONE')),
  eis_contributing boolean default true, hrdf_subject boolean default true,
  children jsonb default '[]',                         -- [{name,dob,studying,oku}] up to 5
  unique (company_id, id_number), unique (company_id, employee_code)
);
alter table profiles add constraint profiles_employee_fk foreign key (employee_id) references employees;

create table statutory_settings (        -- editable rate tables (JSON shaped like PayrollSettings)
  company_id uuid primary key references companies, settings jsonb not null, updated_at timestamptz default now()
);
create table payroll_items (             -- custom additions/deductions (OT x1.5, allowances …)
  id uuid primary key default gen_random_uuid(), company_id uuid not null references companies,
  name text not null, kind text not null check (kind in ('addition','deduction')),
  formula text, taxable boolean default true, epf_subject boolean default true
);
create table payroll_runs (
  id uuid primary key default gen_random_uuid(), company_id uuid not null references companies,
  branch_id uuid references branches, period_year int not null, period_month int not null check (period_month between 1 and 12),
  status text not null default 'draft' check (status in ('draft','finalized')), created_at timestamptz default now(),
  unique (company_id, branch_id, period_year, period_month)
);
create table payslips (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references payroll_runs on delete cascade,
  company_id uuid not null references companies, employee_id uuid not null references employees,
  basic numeric(12,2), additions numeric(12,2) default 0, unpaid_leave numeric(12,2) default 0, gross numeric(12,2),
  epf_ee numeric(12,2), socso_ee numeric(12,2), eis_ee numeric(12,2), pcb numeric(12,2), zakat numeric(12,2) default 0,
  other_deductions numeric(12,2) default 0, net_pay numeric(12,2),
  epf_er numeric(12,2), socso_er numeric(12,2), eis_er numeric(12,2), hrdf numeric(12,2),
  line_items jsonb default '[]', pcb_breakdown jsonb,
  unique (run_id, employee_id)
);

-- ---------- Row-Level Security ----------
create or replace function auth_company() returns uuid language sql stable security definer set search_path = public
  as $$ select company_id from profiles where id = auth.uid() $$;
create or replace function auth_is_admin() returns boolean language sql stable security definer set search_path = public
  as $$ select coalesce((select role = 'admin' from profiles where id = auth.uid()), false) $$;
create or replace function auth_employee() returns uuid language sql stable security definer set search_path = public
  as $$ select employee_id from profiles where id = auth.uid() $$;

alter table companies enable row level security;  alter table branches enable row level security;
alter table profiles enable row level security;   alter table employees enable row level security;
alter table statutory_settings enable row level security; alter table payroll_items enable row level security;
alter table payroll_runs enable row level security; alter table payslips enable row level security;

create policy co_read   on companies for select using (id = auth_company());
create policy co_admin  on companies for all    using (id = auth_company() and auth_is_admin()) with check (id = auth_company() and auth_is_admin());
create policy br_read   on branches  for select using (company_id = auth_company());
create policy br_admin  on branches  for all    using (company_id = auth_company() and auth_is_admin()) with check (company_id = auth_company() and auth_is_admin());
create policy pf_self   on profiles  for select using (id = auth.uid() or (company_id = auth_company() and auth_is_admin()));
create policy pf_admin  on profiles  for all    using (company_id = auth_company() and auth_is_admin()) with check (company_id = auth_company() and auth_is_admin());
create policy em_admin  on employees for all    using (company_id = auth_company() and auth_is_admin()) with check (company_id = auth_company() and auth_is_admin());
create policy em_self_r on employees for select using (id = auth_employee());
create policy ss_admin  on statutory_settings for all using (company_id = auth_company() and auth_is_admin()) with check (company_id = auth_company() and auth_is_admin());
create policy pi_admin  on payroll_items for all using (company_id = auth_company() and auth_is_admin()) with check (company_id = auth_company() and auth_is_admin());
create policy pr_admin  on payroll_runs  for all using (company_id = auth_company() and auth_is_admin()) with check (company_id = auth_company() and auth_is_admin());
create policy ps_admin  on payslips      for all using (company_id = auth_company() and auth_is_admin()) with check (company_id = auth_company() and auth_is_admin());
create policy ps_self   on payslips      for select using (employee_id = auth_employee()
  and exists (select 1 from payroll_runs r where r.id = run_id and r.status = 'finalized'));

-- Staff may edit ONLY personal fields on their own row, via this function (salary/role/branch stay admin-only).
create or replace function update_my_profile(p_phone text, p_address1 text, p_address2 text, p_address3 text, p_city text,
  p_postcode text, p_state text, p_em_name text, p_em_phone text, p_em_relation text, p_bank text, p_acc_name text,
  p_acc_no text, p_marital text) returns void language sql security definer set search_path = public as $$
  update employees set phone=p_phone, address1=p_address1, address2=p_address2, address3=p_address3, city=p_city,
    postcode=p_postcode, state=p_state, emergency_name=p_em_name, emergency_phone=p_em_phone,
    emergency_relation=p_em_relation, bank_name=p_bank, bank_account_name=p_acc_name, bank_account_no=p_acc_no,
    marital_status=p_marital where id = auth_employee();
$$;

-- =====================================================================================
-- NUR KIDZ Payroll — FIX for "permission denied for table companies" (+ staff payslips)
-- SAFE TO RUN ANY TIME, ANY NUMBER OF TIMES. It never deletes data.
-- Supabase → SQL Editor → New query → paste ALL → Run.
-- =====================================================================================

-- 1) Give the logged-in API role the table permissions (Row-Level Security still decides WHICH rows).
--    Newer Supabase projects do NOT grant these automatically — that is what caused the error.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
-- Visitors who are not logged in (anon) must see nothing.
revoke all on all tables in schema public from anon;
revoke execute on all functions in schema public from anon;
-- Same for tables/functions created in the future.
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
alter default privileges in schema public grant execute on functions to authenticated;

-- 2) Staff could not see their own payslips: the policy had to read payroll_runs, which staff cannot read.
--    These helper functions run with owner rights so the check works without opening payroll_runs to everyone.
create or replace function run_is_finalized(p_run uuid) returns boolean language sql stable security definer set search_path = public
  as $$ select exists (select 1 from payroll_runs where id = p_run and status = 'finalized') $$;
create or replace function run_has_my_payslip(p_run uuid) returns boolean language sql stable security definer set search_path = public
  as $$ select exists (select 1 from payslips where run_id = p_run and employee_id = auth_employee()) $$;
grant execute on function run_is_finalized(uuid), run_has_my_payslip(uuid) to authenticated;

drop policy if exists ps_self on payslips;
create policy ps_self on payslips for select using (employee_id = auth_employee() and run_is_finalized(run_id));
drop policy if exists pr_self on payroll_runs;
create policy pr_self on payroll_runs for select using (status = 'finalized' and run_has_my_payslip(id));

-- 3) One company-wide payroll run per month (NULL branch used to allow duplicates).
--    If this line errors with "could not create unique index", you have duplicate runs for a month: tell your developer.
create unique index if not exists payroll_runs_one_per_month on payroll_runs (company_id, period_year, period_month) where branch_id is null;

-- =====================================================================================
-- NUR KIDZ Payroll — PATCH 3: employee import (all Excel columns) + Forms uploads
-- SAFE TO RUN MORE THAN ONCE. Never deletes employees or payslips.
-- Supabase → SQL Editor → New query → paste ALL → Run.
-- =====================================================================================

-- 1) Employees: the Excel has repeated Employee IDs (e.g. 017 x3) and the same person with several jobs
--    (same IC, different start dates). So IC / Employee ID can no longer be "unique".
alter table employees drop constraint if exists employees_company_id_id_number_key;
alter table employees drop constraint if exists employees_company_id_employee_code_key;
alter table employees alter column employee_code set default '';
-- import_key = IC + start date. Re-importing the same file updates people instead of duplicating them.
alter table employees add column if not exists import_key text;
update employees set import_key = coalesce(nullif(id_number, ''), lower(full_name)) || '|' || coalesce(start_date::text, '') where import_key is null;
create unique index if not exists employees_import_key_uq on employees (company_id, import_key);

-- 2) Every remaining column of the PayrollPanda "Employees Data" sheet.
alter table employees add column if not exists alt_email text;
alter table employees add column if not exists emergency_spouse_pcb_no text;
alter table employees add column if not exists emergency_spouse_id_type text;
alter table employees add column if not exists emergency_spouse_id_no text;
alter table employees add column if not exists worker_status text;
alter table employees add column if not exists epf_before_1998 boolean default false;
alter table employees add column if not exists ssfw_no text;
alter table employees add column if not exists non_employment_injury boolean default false;
alter table employees add column if not exists schedule text;
alter table employees add column if not exists payroll_policy text;
alter table employees add column if not exists payroll_cycle text;
alter table employees add column if not exists leave_reason text;
alter table employees add column if not exists reported_to_lhdn boolean default false;
create index if not exists employees_company_lastday on employees (company_id, last_day);

-- 3) Forms: files that the admin uploads into each form section.
create table if not exists form_files (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  section text not null,            -- e.g. 'form-e', 'ea-form'
  file_name text not null, storage_path text not null, size_bytes bigint, content_type text,
  uploaded_by uuid, created_at timestamptz default now()
);
create index if not exists form_files_section on form_files (company_id, section);
alter table form_files enable row level security;
drop policy if exists ff_admin on form_files;
create policy ff_admin on form_files for all using (company_id = auth_company() and auth_is_admin()) with check (company_id = auth_company() and auth_is_admin());
grant select, insert, update, delete on form_files to authenticated;
revoke all on form_files from anon;

-- 4) Private file storage bucket "forms" (only your company's admins can read/write their own folder).
do $$ begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public) values ('forms', 'forms', false) on conflict (id) do nothing;
    execute 'drop policy if exists forms_admin_all on storage.objects';
    execute $p$create policy forms_admin_all on storage.objects for all to authenticated
      using (bucket_id = 'forms' and public.auth_is_admin() and (storage.foldername(name))[1] = public.auth_company()::text)
      with check (bucket_id = 'forms' and public.auth_is_admin() and (storage.foldername(name))[1] = public.auth_company()::text)$p$;
  end if;
end $$;


-- ---------- Seed ----------
insert into companies (name, reg_no, lhdn_e_no) values ('NUR KIDZ SDN BHD','1124418-V','E9122931404');
insert into branches (company_id, name) select id, b from companies, unnest(array['HQ','NUR KIDZ SDN BHD','NUR KIDZ SDN BHD 2']) b;
-- After creating your first user in Auth → Users, promote them:
--   insert into profiles (id, company_id, role, full_name)
--   select '<AUTH_USER_UUID>', id, 'admin', 'Your Name' from companies limit 1;
