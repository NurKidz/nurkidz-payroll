'use client';
import { useEffect, useState } from 'react'; import Link from 'next/link';
import { useApp } from '@/lib/auth'; import { supabase } from '@/lib/supabase'; import { fmt, summarize } from '@/lib/util'; import { useT } from '@/lib/i18n';
import PayrollSummary from '@/components/PayrollSummary';
export default function Dashboard() {
  const { isAdmin, profile, branch } = useApp(); const { t, months } = useT(); const [rows, setRows] = useState<any[]>([]); const [heads, setHeads] = useState(0); const [selKey, setSelKey] = useState<number | null>(null);
  useEffect(() => { (async () => {
    const { data } = await supabase.from('payslips').select('*, payroll_runs(period_year,period_month,status), employees(branch_id)');
    setRows(data || []);
    if (isAdmin) { let q = supabase.from('employees').select('id', { count: 'exact', head: true }).is('last_day', null); if (branch !== 'all') q = q.eq('branch_id', branch); const { count } = await q; setHeads(count || 0); }
  })(); }, [branch, isAdmin]);
  const key = (p: any) => (p.payroll_runs?.period_year || 0) * 100 + (p.payroll_runs?.period_month || 0);
  const list = rows.filter(p => p.payroll_runs && (isAdmin ? (branch === 'all' || p.employees?.branch_id === branch) : true));
  if (!isAdmin) {
    const mine = [...list].sort((a, b) => key(b) - key(a)); const yr = new Date().getFullYear(); const ytd = mine.filter(p => p.payroll_runs.period_year === yr);
    const sum = (f: string) => ytd.reduce((a, p) => a + +p[f], 0);
    return (<div className="space-y-4"><h1 className="text-xl font-semibold">{t('My Dashboard')}</h1>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{[['YTD Gross', sum('gross')], ['YTD EPF', sum('epf_ee')], ['YTD SOCSO', sum('socso_ee')], ['YTD PCB', sum('pcb')]].map(([x, v]: any) => <div key={x} className="card"><div className="text-xs text-slate-500">{t(x)}</div><div className="text-lg font-semibold">RM {fmt(v)}</div></div>)}</div>
      <div className="card"><table className="w-full"><thead><tr><th>{t('Month')}</th><th>{t('Gross')}</th><th>{t('Deductions')}</th><th>{t('Net')}</th><th></th></tr></thead><tbody>
        {mine.map(p => <tr key={p.id}><td>{months[p.payroll_runs.period_month - 1]} {p.payroll_runs.period_year}</td><td>{fmt(p.gross)}</td><td>{fmt(+p.gross - +p.net_pay)}</td><td>{fmt(p.net_pay)}</td><td><Link className="btn" href={`/payslip/${p.id}`}>{t('Download Official Payslip (PDF)')}</Link></td></tr>)}</tbody></table>
        {!mine.length && <p className="text-sm text-slate-500 p-2">{t('No finalized payslips yet.')}</p>}</div></div>);
  }
  // ---- Admin: group payslips by month; click a month to see its payroll summary (like PayrollPanda) ----
  const by: Record<number, any[]> = {}; list.forEach(p => { (by[key(p)] ||= []).push(p); });
  const keys = Object.keys(by).map(Number).sort((a, b) => a - b);
  const active = selKey && by[selKey] ? selKey : keys[keys.length - 1]; const cur = active ? by[active] : [];
  const gOf = (k: number) => summarize(by[k]).gross; const max = Math.max(1, ...keys.map(gOf));
  const S = summarize(cur); const mName = active ? months[(active % 100) - 1] : ''; const yy = active ? Math.floor(active / 100) : '';
  const status = cur[0]?.payroll_runs?.status;
  const label = active ? `${mName} ${yy}` : '';
  return (<div className="space-y-4"><div className="flex justify-between"><h1 className="text-xl font-semibold">{t('Admin Dashboard')}</h1><Link href="/payroll" className="btn">{t('Run monthly payroll')}</Link></div>
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{[['Total Gross', S.gross], ['Total Net', S.net], ['Employer Statutory Cost', S.erTotal]].map(([x, v]: any) => <div key={x} className="card"><div className="text-xs text-slate-500">{t('{label} (selected month)', { label: t(x) })}</div><div className="text-lg font-semibold">RM {fmt(v)}</div></div>)}<div className="card"><div className="text-xs text-slate-500">{t('Active Headcount')}</div><div className="text-lg font-semibold">{heads}</div></div></div>
    <div className="grid lg:grid-cols-[1fr_minmax(340px,440px)] gap-4 items-start">
      <div className="card"><div className="font-medium mb-1">{t('Monthly gross trend')}</div><p className="text-xs text-slate-500 mb-2">{t('Click a month to see its payroll summary.')}</p>
        <div className="flex items-end gap-2 h-44 overflow-x-auto">{keys.map(k => { const on = k === active; return <button key={k} type="button" onClick={() => setSelKey(k)} aria-pressed={on} className={`flex-1 min-w-[44px] text-center text-xs rounded pt-1 ${on ? 'bg-indigo-50 ring-1 ring-indigo-300' : 'hover:bg-slate-100'}`}><div className={`${on ? 'bg-indigo-600' : 'bg-indigo-300'} rounded-t mx-auto w-full`} style={{ height: `${(gOf(k) / max) * 120}px` }} title={fmt(gOf(k))} />{months[(k % 100) - 1].slice(0, 3)} {String(Math.floor(k / 100)).slice(2)}</button>; })}{!keys.length && <p className="text-sm text-slate-500">{t('Run payroll to see trends.')}</p>}</div></div>
      {active ? <PayrollSummary rows={cur} title={`${t('Payroll')} ${label}`} status={status} note={t('Totals are exact sums of the employee amounts for {month} (no rounding).', { month: label })} /> : <div className="card text-sm text-slate-500">{t('No payroll for this month yet.')}</div>}</div></div>);
}
