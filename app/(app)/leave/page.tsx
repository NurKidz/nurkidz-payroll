'use client';
// Leave & Holiday: leave is now managed in the Attendance website. This page shows the approved leave of the selected month.
import { useEffect, useState } from 'react'; import { useApp } from '@/lib/auth'; import { supabase } from '@/lib/supabase'; import { useT } from '@/lib/i18n';
export default function Leave() {
  const { company, isAdmin } = useApp(); const { t, months } = useT(); const now = new Date();
  const [y, setY] = useState(now.getFullYear()), [m, setM] = useState(now.getMonth() + 1), [rows, setRows] = useState<any[]>([]), [err, setErr] = useState('');
  const url = company?.attendance_url || '';
  useEffect(() => { if (!isAdmin) return; setErr(''); supabase.rpc('att_leave_month', { p_year: y, p_month: m }).then(({ data, error }) => { if (error) { setRows([]); setErr(error.message + (/att_leave_month|function/i.test(error.message) ? ' — run supabase/6_phase3.sql in Supabase first.' : '')); } else setRows(data || []); }); }, [y, m, isAdmin]);
  if (!isAdmin) return <p>{t('Admins only.')}</p>;
  const d = (x: string) => x ? `${x.slice(8, 10)}/${x.slice(5, 7)}/${x.slice(0, 4)}` : '';
  return (<div className="space-y-3 max-w-4xl"><div className="flex flex-wrap items-center gap-2"><h1 className="text-xl font-semibold mr-auto">{t('Leave & Holiday')}</h1>
      <select className="inp w-auto" value={m} onChange={e => setM(+e.target.value)}>{months.map((n: string, i: number) => <option key={i} value={i + 1}>{n}</option>)}</select><input className="inp w-24" type="number" value={y} onChange={e => setY(+e.target.value)} />
      {url ? <a className="btn" href={url} target="_blank" rel="noreferrer">{t('Open Attendance website ↗')}</a> : <span className="text-xs text-slate-500">{t('Set the Attendance website address in Settings → Integrations.')}</span>}</div>
    <p className="text-sm text-slate-600">{t('Leave is applied for and approved in the Attendance website (supervisor + HR). Approved leave appears here automatically. Unpaid leave is pulled into payroll with "Pull from Attendance".')}</p>
    {err && <p className="text-sm rounded border border-red-200 bg-red-50 text-red-700 p-2">{err}</p>}
    <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th>{t('Employee')}</th><th>{t('Leave type')}</th><th>{t('From')}</th><th>{t('To')}</th><th>{t('Days')}</th><th>{t('Pay')}</th></tr></thead><tbody>
      {rows.map((r, i) => <tr key={i}><td>{r.full_name}</td><td>{r.leave_type}{r.half_day ? ' (½)' : ''}</td><td>{d(r.start_date)}</td><td>{d(r.end_date)}</td><td>{r.days}</td><td>{r.paid ? t('Paid') : t('Unpaid')}</td></tr>)}</tbody></table>
      {!rows.length && !err && <p className="text-sm text-slate-500 p-2">{t('No approved leave in this month.')}</p>}</div></div>);
}
