-- Run ONCE in Supabase (safe to run twice). Adds: opening balances, salary history, extra tax relief field.
-- 1) Opening balances = year-to-date amounts paid BEFORE the first month run in this system (needed for correct PCB).
create table if not exists payroll_opening (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  employee_id uuid not null references employees(id) on delete cascade,
  period_year int not null,
  gross numeric(12,2) not null default 0,
  epf numeric(12,2) not null default 0,
  pcb numeric(12,2) not null default 0,
  zakat numeric(12,2) not null default 0,
  socso numeric(12,2) not null default 0,
  eis numeric(12,2) not null default 0,
  unique (employee_id, period_year)
);
alter table payroll_opening add column if not exists socso numeric(12,2) not null default 0;
alter table payroll_opening add column if not exists eis numeric(12,2) not null default 0;
alter table payroll_opening enable row level security;
drop policy if exists po_admin on payroll_opening;
create policy po_admin on payroll_opening for all
  using (company_id = auth_company() and auth_is_admin())
  with check (company_id = auth_company() and auth_is_admin());

-- 2) Salary history: the basic salary used for each month follows the latest row dated on or before that month.
create table if not exists salary_history (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  employee_id uuid not null references employees(id) on delete cascade,
  effective_from date not null,
  basic numeric(12,2) not null,
  unique (employee_id, effective_from)
);
alter table salary_history enable row level security;
drop policy if exists sh_admin on salary_history;
create policy sh_admin on salary_history for all
  using (company_id = auth_company() and auth_is_admin())
  with check (company_id = auth_company() and auth_is_admin());

-- 3) Extra yearly tax relief for PCB (lifestyle, insurance, medical, ...). SOCSO/EIS relief is automatic.
alter table employees add column if not exists tax_relief_other numeric(12,2) default 0;
