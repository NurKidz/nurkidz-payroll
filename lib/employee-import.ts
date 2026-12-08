// Employee fields = the PayrollPanda "Employees Data" sheet, column for column.
// One list (FIELDS) drives: import, export, the edit form. Pure functions (no browser/DB) so they can be tested.
export type FieldType = 'text' | 'date' | 'num' | 'bool' | 'pct' | 'branch';
export interface Field { key: string; header: string; type: FieldType; section: string; options?: string[] }
export const SECTIONS = ['Personal', 'Contact', 'Payment', 'Employment', 'Statutory', 'Group', 'Archive'];
const F = (section: string, key: string, header: string, type: FieldType = 'text', options?: string[]): Field => ({ key, header, type, section, options });
export const FIELDS: Field[] = [
  F('Personal', 'full_name', 'Full Name'), F('Personal', 'email', 'Email Address'), F('Personal', 'id_type', 'ID Type', 'text', ['NRIC', 'Passport']), F('Personal', 'id_number', 'ID Number'),
  F('Personal', 'dob', 'Date of Birth', 'date'), F('Personal', 'gender', 'Gender', 'text', ['Male', 'Female']), F('Personal', 'race', 'Race'), F('Personal', 'nationality', 'Nationality'),
  F('Personal', 'residential_status', 'Residential Status', 'text', ['Resident', 'Non-resident']), F('Personal', 'has_pr', 'Has PR?', 'bool'), F('Personal', 'ability_status', 'Ability Status', 'text', ['Non-disabled', 'Disabled']),
  F('Personal', 'marital_status', 'Marital Status', 'text', ['Single', 'Married', 'Divorced or widowed']), F('Personal', 'spouse_ability', "Spouse's Ability Status", 'text', ['Non-disabled', 'Disabled']),
  F('Personal', 'spouse_employment', "Spouse's Employment Status", 'text', ['Employed', 'Unemployed']),
  F('Contact', 'alt_email', 'Alternate Email'), F('Contact', 'phone', 'Phone Number'), F('Contact', 'address1', 'Address Line 1'), F('Contact', 'address2', 'Address Line 2'), F('Contact', 'address3', 'Address Line 3'),
  F('Contact', 'city', 'City'), F('Contact', 'postcode', 'Postcode'), F('Contact', 'state', 'State'), F('Contact', 'emergency_name', 'Emergency Contact Name'), F('Contact', 'emergency_phone', 'Emergency Contact Number'),
  F('Contact', 'emergency_relation', 'Emergency Contact Relation'), F('Contact', 'emergency_spouse_pcb_no', 'Emergency Contact Spouse PCB Number'), F('Contact', 'emergency_spouse_id_type', 'Emergency Contact Spouse ID Type'),
  F('Contact', 'emergency_spouse_id_no', 'Emergency Contact Spouse ID Number'),
  F('Payment', 'payment_method', 'Payment Method'), F('Payment', 'bank_name', 'Bank Name'), F('Payment', 'bank_account_name', 'Account Name'), F('Payment', 'bank_account_no', 'Account Number'),
  F('Employment', 'position', 'Position'), F('Employment', 'start_date', 'Start Date', 'date'), F('Employment', 'basic_salary', 'Salary/Wage Amount (RM)', 'num'), F('Employment', 'salary_frequency', 'Salary/Wage Frequency'),
  F('Employment', 'worker_status', 'Worker Status'), F('Employment', 'employee_code', 'Employee ID'),
  F('Statutory', 'epf_contributing', 'Contributing to EPF?', 'bool'), F('Statutory', 'epf_before_1998', 'EPF Member Before August 1998?', 'bool'), F('Statutory', 'epf_employee_rate', 'Employee EPF Rate', 'pct'),
  F('Statutory', 'epf_vol_employee_rate', 'Voluntary Employee EPF Rate', 'pct'), F('Statutory', 'epf_vol_employer_rate', 'Voluntary Employer EPF Rate', 'pct'), F('Statutory', 'epf_no', 'EPF Number'),
  F('Statutory', 'pcb_borne_by_employer', 'PCB Borne by Employer?', 'bool'), F('Statutory', 'pcb_no', 'PCB Number'), F('Statutory', 'tax_relief_other', 'Other Tax Relief for PCB (RM per year)', 'num'),
  F('Statutory', 'socso_category', 'SOCSO Contribution', 'text', ['CAT1', 'CAT2', 'NONE']), F('Statutory', 'ssfw_no', 'SSFW Number'), F('Statutory', 'non_employment_injury', 'Lindung 24 Jam (SKBBK) - employee pays?', 'bool'),
  F('Statutory', 'eis_contributing', 'Contributing to EIS?', 'bool'),
  F('Group', 'department', 'Department'), F('Group', 'branch_id', 'Location', 'branch'), F('Group', 'schedule', 'Schedule'), F('Group', 'payroll_policy', 'Payroll Policy'), F('Group', 'payroll_cycle', 'Payroll Cycle'),
  F('Archive', 'last_day', 'Last Day', 'date'), F('Archive', 'leave_reason', 'Reason', 'text', ['Resigned', 'Terminated', 'Redundant', 'Other']), F('Archive', 'reported_to_lhdn', 'Reported To LHDN?', 'bool'),
];
export const LEAVE_REASONS = ['Resigned', 'Terminated', 'Redundant', 'Other'];
export const CHILD_BANDS = ['Under 18', '18 or Over'];
export const CHILD_STUDYING = ['', 'Diploma or higher (Malaysia)', 'Degree or higher (Abroad)'];

export const clean = (v: any) => String(v ?? '').replace(/\s+/g, ' ').trim();
const isYes = (v: any) => clean(v).toLowerCase() === 'yes';
const num = (v: any) => { const n = parseFloat(clean(v).replace(/,/g, '').replace(/^RM/i, '')); return isFinite(n) ? n : 0; };
const pct = (v: any, def: number) => { const s = clean(v); if (!s || s.toLowerCase() === 'none') return def; const n = parseFloat(s.replace('%', '')); return isFinite(n) ? n / 100 : def; };
const p2 = (n: number) => String(n).padStart(2, '0');
/** dd/mm/yyyy text, yyyy-mm-dd text, Excel serial number or JS Date -> 'yyyy-mm-dd' (or null). */
export function toISO(v: any): string | null {
  if (v === null || v === undefined || v === '') return null;
  if (v instanceof Date) return isNaN(+v) ? null : `${v.getFullYear()}-${p2(v.getMonth() + 1)}-${p2(v.getDate())}`;
  if (typeof v === 'number') { if (v < 1) return null; const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000); return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`; }
  const s = clean(v); let m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
  if (m) { const y = m[3].length === 2 ? (+m[3] > 50 ? 1900 : 2000) + +m[3] : +m[3]; return `${y}-${p2(+m[2])}-${p2(+m[1])}`; }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}
export const socsoCat = (v: any) => { const s = clean(v); return /invalidity/i.test(s) ? 'CAT1' : /employment injury/i.test(s) ? 'CAT2' : 'NONE'; };
export const socsoLabel = (c: string) => c === 'CAT1' ? 'Employment Injury Scheme and Invalidity Scheme' : c === 'CAT2' ? 'Employment Injury Scheme' : 'Not Applicable';

export interface ParseResult { records: any[]; active: number; archived: number; skipped: string[]; warnings: string[]; error?: string }
export function parseRows(rows: any[][], branches: { id: string; name: string }[], companyId: string): ParseResult {
  const out: ParseResult = { records: [], active: 0, archived: 0, skipped: [], warnings: [] };
  const hi = rows.findIndex(r => clean(r?.[0]).toLowerCase() === 'full name');
  if (hi < 0) { out.error = 'Could not find the header row (a cell reading "Full Name" in column A). Please use the PayrollPanda Employees.xlsx file.'; return out; }
  const H = rows[hi].map(clean); const col = (n: string) => H.indexOf(n); const c0 = col('Dependent Child 1');
  const missing = FIELDS.filter(f => f.key !== 'branch_id' && col(f.header) < 0 && ['full_name', 'id_number', 'basic_salary', 'start_date'].includes(f.key)).map(f => f.header);
  if (missing.length) { out.error = 'These columns are missing: ' + missing.join(', '); return out; }
  const hq = branches.find(b => b.name.toLowerCase() === 'hq') || branches[0];
  const byName = (n: string) => { const s = clean(n).replace(/^schedule\s*-\s*/i, '').toLowerCase(); return s ? branches.find(b => b.name.toLowerCase() === s) : undefined; };
  let inArchive = false; const seen = new Map<string, number>();
  for (let i = hi + 1; i < rows.length; i++) {
    const r = rows[i] || []; const name = clean(r[0]); const line = i + 1;
    if (!name) continue;
    if (/^archived employees?$/i.test(name)) { inArchive = true; continue; }
    const g = (n: string) => { const k = col(n); return k < 0 ? '' : r[k]; };
    if (!clean(g('ID Number')) && !clean(g('Start Date')) && !clean(g('Salary/Wage Amount (RM)'))) { out.skipped.push(`Row ${line}: "${name}" has no ID number, start date or salary`); continue; }
    const rec: any = { company_id: companyId };
    for (const f of FIELDS) {
      if (f.key === 'branch_id') { const b = byName(clean(g('Location'))) || byName(clean(g('Schedule'))) || byName(clean(g('Payroll Policy'))) || hq; rec.branch_id = b?.id ?? null; continue; }
      const v = g(f.header);
      rec[f.key] = f.type === 'date' ? toISO(v) : f.type === 'num' ? num(v) : f.type === 'bool' ? isYes(v)
        : f.type === 'pct' ? pct(v, f.key === 'epf_employee_rate' ? 0.11 : 0) : f.key === 'socso_category' ? socsoCat(v) : (clean(v) || null);
    }
    rec.employee_code = clean(g('Employee ID')); rec.full_name = name;
    rec.children = c0 < 0 ? [] : [0, 1, 2, 3, 4].map(k => {
      const band = clean(r[c0 + 4 * k]); if (!band) return null; const ab = clean(r[c0 + 4 * k + 1]);
      return { band, oku: !!ab && ab.toLowerCase() !== 'non-disabled', studying: clean(r[c0 + 4 * k + 2]), pcb_pct: num(r[c0 + 4 * k + 3]) || 100 };
    }).filter(Boolean);
    if (inArchive && !rec.last_day) { rec.last_day = rec.start_date || new Date().toISOString().slice(0, 10); out.warnings.push(`Row ${line}: "${name}" is under "Archived Employees" but has no Last Day — archived anyway.`); }
    // import_key = same person + same start date. Re-importing updates; rehires (same IC, new start date) stay separate records.
    rec.import_key = `${clean(rec.id_number) || name.toLowerCase()}|${rec.start_date || ''}`;
    if (seen.has(rec.import_key)) { out.warnings.push(`Row ${line}: "${name}" repeats row ${seen.get(rec.import_key)} (same ID + start date) — the later row wins.`); out.records[out.records.findIndex(x => x.import_key === rec.import_key)] = rec; }
    else { seen.set(rec.import_key, line); out.records.push(rec); }
    rec.last_day ? out.archived++ : out.active++;
  }
  // recount after replacements
  out.active = out.records.filter(x => !x.last_day).length; out.archived = out.records.length - out.active;
  return out;
}
export function exportRows(list: any[], branches: { id: string; name: string }[]) {
  return list.map(e => { const o: any = {}; for (const f of FIELDS) { const v = e[f.key];
    o[f.header] = f.key === 'branch_id' ? (branches.find(b => b.id === v)?.name || '') : f.type === 'bool' ? (v ? 'Yes' : 'No') : f.type === 'pct' ? Math.round((+v || 0) * 10000) / 100 + '%'
      : f.key === 'socso_category' ? socsoLabel(v) : f.type === 'date' && v ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)}` : v ?? ''; } return o; });
}
