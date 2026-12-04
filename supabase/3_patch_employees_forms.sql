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

-- 5) CHECK
select 'employees now' as check_name, count(*)::text as value from employees
union all select 'employees without import_key (expect 0)', count(*)::text from employees where import_key is null
union all select 'forms bucket exists (expect 1)', count(*)::text from storage.buckets where id = 'forms';
