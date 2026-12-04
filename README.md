# NUR KIDZ Payroll — setup & publish guide (RM0)

You need: a free GitHub account, a free Supabase account, a free Vercel account. No coding tools required.

## Step 1 — Database (Supabase)
1. supabase.com → **New project** (Free plan). Save the database password somewhere safe. Wait ~2 min.
2. Left menu **SQL Editor → New query** → open `supabase/schema.sql`, paste ALL of it → **Run**. (Run it only once. If you already did, run `supabase/fix_permissions.sql` instead.)
3. **Project Settings → API**: copy the **Project URL** and the **anon public** key. (Never use the service_role key.)

## Step 2 — Upload the code to GitHub (no git needed)
1. github.com → **New repository** → name `nurkidz-payroll` → **Private** → Create.
2. Unzip this package on your computer. On the repo page click **uploading an existing file**.
3. Open the unzipped folder and drag in its **contents** (app, components, lib, supabase, package.json, …, not the outer folder). Make sure `package.json` is at the top level of the repo. Click **Commit changes**.

## Step 3 — Publish (Vercel)
1. vercel.com → sign in with GitHub → **Add New → Project** → import `nurkidz-payroll`.
2. Open **Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL` = your Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = your anon key
3. Click **Deploy**. After ~2 min you get `https://nurkidz-payroll-xxxx.vercel.app`.
4. Back in Supabase: **Authentication → URL Configuration** → set **Site URL** to that address.

## Step 4 — Create your Admin login
1. Supabase → **Authentication → Users → Add user** → your email + password (tick Auto Confirm). Copy the user's **UID**.
2. SQL Editor, run (replace the UID and name):
   ```sql
   insert into profiles (id, company_id, role, full_name)
   select 'PASTE-UID-HERE', id, 'admin', 'Your Name' from companies limit 1;
   ```
3. Open your website and sign in.

## Step 5 — First-time use
1. **Employees → Import XLSX/CSV**: upload PayrollPanda `Employees.xlsx` → check the preview (it shows how many are active / archived) → **Confirm import**. Active, Archived and All tabs, search, Edit, Archive, Restore and Delete are on that page. People with payslips cannot be deleted (payroll records must be kept) — archive them instead.
2. **Settings → Company Settings**: fill EPF/SOCSO/HRDF numbers (E-number is pre-filled). **Payroll Settings → Save rates** once so rates are stored.
3. **Payroll**: pick month → enter unpaid-leave days/additions → **Calculate** → **Save draft** → compare with PayrollPanda → **Finalize**.
4. **Staff logins**: create each in Supabase Authentication → Users, then **Settings → Manage Users**: paste the UID, pick role *User* and link the employee. Staff then see only their own dashboard and payslips.
5. Payslip: open from Reports (admin) or Dashboard (staff) → **Print / Save as PDF**.


## What's new in v2
- **Dashboard (admin):** click any month in the trend chart → PayrollPanda-style *Payroll Summary* (Net salaries, Total cost, Employee contributions: EPF/SOCSO/EIS/PCB, Employer contributions: EPF/SOCSO/EIS/HRDF, with totals).
- **Payroll tab:** the same summary beside the table (live while calculating, or saved figures for the month); per-employee employer columns (EPF/SOCSO/EIS/HRDF) and a totals row. Reports also shows the summary.
- **No rounding of totals:** summary totals are added in exact sen (4999.75 stays 4999.75, never 4999.80).
- **English / Bahasa Malaysia:** EN | BM switch at the top right (next to the branch selector, also on the login page). Choice is remembered per browser. Payslip amount-in-words follows the language.
- **Logo:** upload `logo_nurkidz.jpg` into the repo's `public/` folder (sidebar, login, payslip, browser tab icon).
- No database change is needed for v2.

## Troubleshooting (read this first if something does not work)
- **Import stops, or "column … does not exist" / "import_key"**: run `supabase/patch3_employees_forms.sql` in the Supabase SQL Editor (safe to repeat), then import again.
- **"permission denied for table companies"** (or any "permission denied for table …"): Supabase → SQL Editor → paste ALL of `supabase/fix_permissions.sql` → Run. Safe to run again, never deletes data. Then press **Try again** in the app.
- **"Your login has no profile yet"**: the screen shows the exact SQL (with your UID) to run once.
- **Staff cannot see payslips**: the same `fix_permissions.sql` repairs this. Payslips only appear after the admin presses **Finalize**.
- **White page / "not connected to the database"**: add the two Environment Variables in Vercel, then **Redeploy** (changing variables does not apply until you redeploy).
- Settings pages: use the tabs at the top of Settings, or the sidebar. Every Save now shows either "Saved." or the real error text.

## Forms
Forms → click a form → **Upload file(s)**. Files are stored privately in Supabase Storage (bucket `forms`, admins only, 20 MB each). Needs `supabase/patch3_employees_forms.sql` to have been run once.

## Updating later
Edit a file on GitHub (or upload a new version) → Vercel redeploys automatically.

## Known limits (honest list)
- Built without being able to run `npm install` here, so first deploy may need small fixes; type errors are set to not block the build. If Vercel shows a build error, send me the log.
- **Phase 2, not built:** Form E / EA / CP8D, EPF Borang A, SOCSO 8A, EIS, HRDF files, LHDN audit .txt generator, PCB breakdown PDF, yearly reports, custom payroll item formulas (Overtime ×1.5 etc. are entered as a manual "Additions" amount for now).
- PCB: SOCSO/EIS and other reliefs (e.g. RM350 SOCSO relief) are not auto-included; tax bands must be verified against current LHDN tables. Compare 2–3 employees with PayrollPanda before trusting it.
- SOCSO employee share: see earlier note: PayrollPanda's November figures look higher than the statutory 0.5% for most staff.
- Supabase Free pauses after ~7 days idle (data kept; click Restore). Vercel Hobby is "non-commercial" in its terms. Check if Pro is needed.
