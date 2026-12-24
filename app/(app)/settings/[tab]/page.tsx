'use client';
import { useEffect, useState } from 'react'; import Link from 'next/link'; import { useParams } from 'next/navigation';
import { useApp } from '@/lib/auth'; import { supabase } from '@/lib/supabase'; import { DEFAULT_SETTINGS } from '@/lib/malaysia-payroll'; import { jsonSafe, loadSettings } from '@/lib/util'; import { useT } from '@/lib/i18n'; import DataBackup from '@/components/DataBackup';
const TABS: [string, string][] = [['company', 'Company'], ['payroll', 'Payroll rates'], ['integrations', 'Integrations'], ['users', 'Manage users'], ['backup', 'Data backup']];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export default function Settings() {
  const { tab } = useParams() as any; const { isAdmin, company, branches, profile, reload } = useApp(); const { t } = useT(); const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  if (!isAdmin) return <p>{t('Admins only.')}</p>;
  // Every save goes through here: shows the real error text (never fails silently) and refreshes company/branches.
  const run = async (fn: () => Promise<any>, done = 'Saved.') => { setMsg({ t: t('Saving…') }); try { const { error } = (await fn()) || ({} as any); if (error) setMsg({ t: error.message, bad: true }); else { setMsg({ t: t(done) }); await reload(); } } catch (x: any) { setMsg({ t: String(x?.message || x), bad: true }); } };
  const valid = TABS.some(([k]) => k === tab);
  return (<div className="space-y-3 max-w-3xl"><h1 className="text-xl font-semibold">{t('Settings')}</h1>
    <nav className="flex flex-wrap gap-1 border-b">{TABS.map(([k, l]) => <Link key={k} href={`/settings/${k}`} className={`px-3 py-1.5 text-sm rounded-t ${tab === k ? 'bg-indigo-600 text-white' : 'hover:bg-slate-100'}`}>{t(l)}</Link>)}</nav>
    {msg && <p className={`text-sm rounded border p-2 ${msg.bad ? 'bg-red-50 border-red-200 text-red-700' : 'bg-green-50 border-green-200 text-green-800'}`}>{msg.t}</p>}
    {!valid && <p className="text-sm">{t('Choose a tab above.')}</p>}
    {tab === 'company' && <Company key={company.id} company={company} branches={branches} run={run} />}
    {tab === 'payroll' && <PayrollRates company={company} run={run} setMsg={setMsg} />}
    {tab === 'integrations' && <Jibble company={company} run={run} />}
    {tab === 'users' && <Users company={company} me={profile} run={run} setMsg={setMsg} />}
    {tab === 'backup' && <DataBackup />}</div>);
}
function Company({ company, branches, run }: any) {
  const { t } = useT(); const [c, setC] = useState<any>(company), [nb, setNb] = useState('');
  const F: [string, string][] = [['name', 'Company name'], ['reg_no', 'Reg No'], ['epf_no', 'EPF employer no'], ['socso_no', 'SOCSO employer no'], ['lhdn_e_no', 'LHDN E-number'], ['hrdf_no', 'HRDF no'], ['address', 'Address'], ['logo_url', 'Logo URL']];
  return (<><div className="card grid grid-cols-2 gap-2">{F.map(([k, l]) => <label key={k} className="text-xs">{t(l)}<input className="inp" value={c[k] ?? ''} onChange={e => setC({ ...c, [k]: e.target.value })} /></label>)}
    <div className="col-span-2"><button className="btn" onClick={() => run(async () => { if (!String(c.name || '').trim()) return { error: { message: t('Company name is required.') } }; const { id, created_at, ...rest } = c; return supabase.from('companies').update(rest).eq('id', id); })}>{t('Save company')}</button></div></div>
    <div className="card"><b>{t('Branches')}</b><ul className="text-sm list-disc ml-5">{branches.map((b: any) => <li key={b.id}>{b.name}</li>)}</ul>
      <div className="flex gap-2 mt-2"><input className="inp" placeholder={t('New branch name')} value={nb} onChange={e => setNb(e.target.value)} />
        <button className="btn" onClick={() => run(async () => { const n = nb.trim(); if (!n) return { error: { message: t('Type a branch name first.') } }; const r = await supabase.from('branches').insert({ company_id: company.id, name: n }); if (!r.error) setNb(''); return r; }, 'Branch added.')}>{t('Add')}</button></div></div></>);
}
function PayrollRates({ company, run, setMsg }: any) {
  const { t: tr } = useT(); const [t, setT] = useState('');
  useEffect(() => { loadSettings(company.id).then(s => setT(jsonSafe(s))).catch(() => setT(jsonSafe(DEFAULT_SETTINGS))); }, [company.id]);
  return (<div className="card space-y-2"><p className="text-sm text-slate-600">{tr('EPF rates/brackets, SOCSO/EIS rates & caps, HRDF %, unpaid-leave divisor, PCB reliefs and tax bands. The "attendance" block sets overtime pay from the Attendance website: daysPerMonth, hoursPerDay, otRate (work-day overtime) and restDayOtRate (0 = rest-day/holiday hours are not paid automatically; use 2 for double pay). Paste the official PERKESO table into socso.table as [{upTo, employeeCat1, employerCat1, employerCat2}].')}</p>
    <textarea className="inp font-mono h-96" value={t} onChange={e => setT(e.target.value)} />
    <div className="flex gap-2"><button className="btn" onClick={() => { let j: any; try { j = JSON.parse(t); } catch (x: any) { setMsg({ t: tr('Not valid JSON: {m}', { m: x.message }), bad: true }); return; } run(async () => supabase.from('statutory_settings').upsert({ company_id: company.id, settings: j, updated_at: new Date().toISOString() }), 'Rates saved.'); }}>{tr('Save rates')}</button>
      <button className="btn2" onClick={() => setT(jsonSafe(DEFAULT_SETTINGS))}>{tr('Reset to defaults')}</button></div></div>);
}
function Jibble({ company, run }: any) {   // kept under the old name so the tab list does not change: it now holds the Attendance website address
  const { t } = useT(); const [u, setU] = useState(company.attendance_url || '');
  return (<div className="card space-y-2"><label className="text-xs">{t('Attendance website address')}<input className="inp" placeholder="https://nurkidz-attendance.vercel.app" value={u} onChange={e => setU(e.target.value)} /></label>
    <button className="btn" onClick={() => run(async () => supabase.from('companies').update({ attendance_url: u.trim() }).eq('id', company.id))}>{t('Save')}</button>
    <p className="text-xs text-slate-500">{t('The Attendance website replaces Jibble. Hours, break, overtime and approved leave flow into Payroll automatically through the same database (Payroll → Pull from Attendance).')}</p></div>);
}
function Users({ company, me, run, setMsg }: any) {
  const { t } = useT(); const blank = { id: '', full_name: '', role: 'user', employee_id: '' };
  const [ps, setPs] = useState<any[]>([]), [emps, setEmps] = useState<any[]>([]), [f, setF] = useState<any>(blank);
  const load = async () => { setPs((await supabase.from('profiles').select('*').order('full_name')).data || []); setEmps((await supabase.from('employees').select('id,full_name').order('full_name')).data || []); };
  useEffect(() => { load(); }, []);
  const save = () => {
    const id = f.id.trim(); if (!UUID.test(id)) { setMsg({ t: t('Paste the Auth User UID (from Supabase → Authentication → Users). It looks like 3f2a…-…-…'), bad: true }); return; }
    if (id === me.id && f.role !== 'admin') { setMsg({ t: t('You cannot remove your own admin role.'), bad: true }); return; }
    run(async () => { const r = await supabase.from('profiles').upsert({ id, company_id: company.id, role: f.role, full_name: f.full_name.trim() || null, employee_id: f.employee_id || null }); if (!r.error) { setF(blank); load(); } else if (/foreign key/i.test(r.error.message)) return { error: { message: 'That UID does not exist in Supabase Authentication → Users. Create the user there first, then copy its UID.' } }; return r; }, 'Login saved.'); };
  return (<><div className="card overflow-x-auto"><table className="w-full"><thead><tr><th>{t('Name')}</th><th>{t('Role')}</th><th>{t('Linked employee')}</th><th></th></tr></thead><tbody>{ps.map(p => <tr key={p.id}><td>{p.full_name || p.id.slice(0, 8)}</td><td>{t(p.role)}</td><td>{emps.find(e => e.id === p.employee_id)?.full_name || '—'}</td><td><button className="btn2" onClick={() => setF({ id: p.id, full_name: p.full_name || '', role: p.role, employee_id: p.employee_id || '' })}>{t('Edit')}</button></td></tr>)}</tbody></table></div>
    <div className="card space-y-2"><b>{t('Add / update a login')}</b><p className="text-xs text-slate-500">{t('Step 1: create the person in Supabase → Authentication → Users (also used to reset passwords). Step 2: paste their User UID here.')}</p>
      <input className="inp" placeholder={t('Auth User UID')} value={f.id} onChange={e => setF({ ...f, id: e.target.value })} /><input className="inp" placeholder={t('Display name')} value={f.full_name} onChange={e => setF({ ...f, full_name: e.target.value })} />
      <select className="inp" value={f.role} onChange={e => setF({ ...f, role: e.target.value })}><option value="user">{t('User (sees own payslips only)')}</option><option value="admin">Admin</option></select>
      <select className="inp" value={f.employee_id} onChange={e => setF({ ...f, employee_id: e.target.value })}><option value="">{t('— link employee —')}</option>{emps.map(e => <option key={e.id} value={e.id}>{e.full_name}</option>)}</select>
      <div className="flex gap-2"><button className="btn" onClick={save}>{t('Save login')}</button><button className="btn2" onClick={() => setF(blank)}>{t('Clear')}</button></div></div></>);
}
