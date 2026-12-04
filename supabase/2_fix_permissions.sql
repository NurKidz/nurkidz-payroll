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

-- 4) CHECK — you should see ONE row per line below with the numbers shown in the "expect" column.
select 'companies (expect >= 1)' as check_name, count(*)::text as value from companies
union all select 'profiles (expect >= 1)', count(*)::text from profiles
union all select 'profiles pointing to a missing company (expect 0)', count(*)::text from profiles p where not exists (select 1 from companies c where c.id = p.company_id)
union all select 'admin logins (expect >= 1)', count(*)::text from profiles where role = 'admin'
union all select 'authenticated can read companies (expect true)', has_table_privilege('authenticated', 'public.companies', 'SELECT')::text;
