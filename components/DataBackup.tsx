'use client';
// DATA BACKUP (admin only, READ ONLY): download every payroll table, then check the file against the live database before old data is cleared.
// Nothing here writes or deletes anything.
import { useState } from 'react'; import { supabase } from '@/lib/supabase'; import { useT } from '@/lib/i18n';
const TABLES: [string, string][] = [['companies', 'Company'], ['branches', 'Branches'], ['employees', 'Employees'], ['salary_history', 'Salary history'], ['payroll_opening', 'Opening balances'], ['payroll_runs', 'Payroll runs'], ['payslips', 'Payslips'], ['payroll_items', 'Payroll items'], ['statutory_settings', 'Payroll rates'], ['form_files', 'Form files'], ['profiles', 'Logins (no passwords)']];
const PAGE = 1000;
async function readTable(name: string, onPage?: (n: number) => void) {
  const out: any[] = []; let order = true;
  for (let from = 0; ; from += PAGE) {
    let q: any = supabase.from(name).select('*'); if (order) q = q.order('id');
    let { data, error } = await q.range(from, from + PAGE - 1);
    if (error && order && /id/.test(error.message)) { order = false; from -= PAGE; continue; }
    if (error) { if (/does not exist|schema cache/.test(error.message)) return null; throw new Error(name + ': ' + error.message); }
    out.push(...(data || [])); onPage?.(out.length); if (!data || data.length < PAGE) break;
  }
  return out;
}
const idKey = (rows: any[]) => rows.some(r => r.id === undefined) ? null : rows.map(r => String(r.id)).sort().join('|');
const hash = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return String(h >>> 0); };
const csv = (rows: any[]) => { const cols = [...new Set(rows.flatMap(r => Object.keys(r)))]; const c = (v: any) => { if (v === null || v === undefined) return ''; const s = typeof v === 'object' ? JSON.stringify(v) : String(v); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }; return '\ufeff' + [cols.join(','), ...rows.map(r => cols.map(k => c(r[k])).join(','))].join('\r\n'); };
const save = (name: string, text: string, type: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
const stamp = () => new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');

export default function DataBackup() {
  const { t } = useT(); const [tab, setTab] = useState<'download' | 'check'>('download'); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');
  const [res, setRes] = useState<any>(null); const [ticks, setTicks] = useState<boolean[]>([false, false, false, false, false, false]);
  const checklist = ['Every table shows Match below', 'I opened the file or the CSVs and the data looks right (employees, payslips, runs)', 'The file is saved in two safe places outside this website', 'A Supabase backup or export was taken the same day', 'The Staff Portal data was also downloaded and checked', 'The current year is kept: only records before a chosen year are cleared'];
  const all = async () => {
    setBusy(true); setRes(null);
    try {
      const file: any = { made_at: new Date().toISOString(), app: 'Nurkidz Payroll', manifest: {}, tables: {} };
      for (const [n] of TABLES) { setMsg(`${t('Reading')} ${n}…`); const r = await readTable(n, k => setMsg(`${t('Reading')} ${n}: ${k}`)); if (!r) continue; file.tables[n] = r; const k = idKey(r); file.manifest[n] = { count: r.length, ids: k === null ? null : hash(k) }; }
      save(`nurkidz-payroll-backup-${stamp()}.json`, JSON.stringify(file), 'application/json'); setMsg(t('Done. Now open the tab "Check before clearing" and choose the file you just downloaded.'));
    } catch (e: any) { setMsg(e.message || 'Failed'); } finally { setBusy(false); }
  };
  const one = async (n: string) => { setBusy(true); try { setMsg(`${t('Reading')} ${n}…`); const r = await readTable(n); if (r) save(`${n}-${stamp()}.csv`, csv(r), 'text/csv'); setMsg(t('Downloaded') + ' ' + n); } catch (e: any) { setMsg(e.message); } finally { setBusy(false); } };
  const check = async (f: File | undefined) => {
    if (!f) return; setBusy(true); setRes(null);
    try {
      const file = JSON.parse(await f.text()); if (!file.tables || !file.manifest) throw new Error(t('This is not a backup file from "Download all".'));
      const lines: any[] = [];
      for (const [n] of TABLES) {
        setMsg(`${t('Checking')} ${n}…`); const live = await readTable(n); if (!live) continue; const ft = file.tables[n]; const lk = idKey(live);
        if (!ft) { lines.push({ n, file: '-', db: live.length, ok: false, why: t('Missing from the file') }); continue; }
        const fk = idKey(ft), man = file.manifest[n]; const ok = ft.length === live.length && (lk === null || fk === lk) && man?.count === ft.length;
        lines.push({ n, file: ft.length, db: live.length, ok, why: ok ? '' : ft.length < live.length ? t('Database has newer records: download again') : ft.length > live.length ? t('File has more records than the database') : t('Records differ: download again') });
      }
      setRes({ at: file.made_at, lines, ok: lines.every(l => l.ok) }); setMsg('');
    } catch (e: any) { setRes({ error: e.message || 'This file cannot be read.' }); setMsg(''); } finally { setBusy(false); }
  };
  const safe = res?.ok && ticks.every(Boolean);
  return (<div className="space-y-3"><p className="text-sm text-slate-600">{t('Download everything, then check the file before any old data is cleared. This page only reads: it never changes or deletes anything.')}</p>
    <div className="flex gap-1">{(['download', 'check'] as const).map(k => <button key={k} className={'px-3 py-1.5 text-sm rounded ' + (tab === k ? 'bg-indigo-600 text-white' : 'bg-slate-100')} onClick={() => setTab(k)}>{t(k === 'download' ? 'Download' : 'Check before clearing')}</button>)}</div>
    {msg && <p className="text-sm text-slate-600">{msg}</p>}
    {tab === 'download' && <div className="space-y-3"><div className="card"><button className="btn" disabled={busy} onClick={all}>{t('Download all')}</button><p className="text-xs text-slate-500 mt-2">{t('One file with every table below. Keep it in a safe place outside this website.')}</p></div>
      <div className="card"><b className="text-sm">{t('Download one table (CSV, opens in Excel)')}</b><table className="w-full mt-1"><tbody>{TABLES.map(([n, l]) => <tr key={n}><td>{t(l)}</td><td className="text-xs text-slate-500">{n}</td><td className="text-right"><button className="btn2" disabled={busy} onClick={() => one(n)}>{t('Download CSV')}</button></td></tr>)}</tbody></table></div></div>}
    {tab === 'check' && <div className="space-y-3"><div className="card"><b className="text-sm">{t('Check a downloaded file')}</b><p className="text-xs text-slate-500 my-1">{t('Choose the .json file from "Download all". Every table in it is compared with the live database right now. Nothing is changed.')}</p>
        <input type="file" accept=".json,application/json" disabled={busy} onChange={e => check(e.target.files?.[0])} />
        {res?.error && <p className="text-sm text-red-700 mt-2">{res.error}</p>}
        {res?.lines && <div className="mt-2"><p className="text-sm font-semibold">{res.ok ? t('Every table matches the database.') : t('Some tables do not match. Download again, then check again.')} <span className="font-normal text-slate-500">{new Date(res.at).toLocaleString()}</span></p>
          <table className="w-full"><thead><tr><th>{t('Table')}</th><th>{t('In file')}</th><th>{t('In database')}</th><th>{t('Result')}</th></tr></thead><tbody>{res.lines.map((l: any) => <tr key={l.n}><td>{l.n}</td><td>{l.file}</td><td>{l.db}</td><td>{l.ok ? t('Match') : <b className="text-red-700">{l.why}</b>}</td></tr>)}</tbody></table></div>}</div>
      <div className="card"><b className="text-sm">{t('Before anything is cleared')}</b><ul className="text-sm space-y-1 mt-1">{checklist.map((c, i) => <li key={i}><label className="flex gap-2"><input type="checkbox" checked={ticks[i]} onChange={e => setTicks(ticks.map((x, j) => j === i ? e.target.checked : x))} />{t(c)}</label></li>)}</ul>
        <p className={'text-sm mt-2 ' + (safe ? 'font-semibold text-green-800' : 'text-slate-600')}>{safe ? t('All checks passed. It is safe to ask the developer to clear records older than the chosen year.') : t('Not safe to clear yet: finish the file check and tick every box.')}</p>
        <p className="text-xs text-slate-500 mt-1">{t('Clearing is never done from this page. The developer clears old records in Supabase, by year, only after all boxes above are ticked.')}</p></div></div>}</div>);
}
