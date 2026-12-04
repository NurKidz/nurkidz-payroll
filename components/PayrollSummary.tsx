'use client';
import { summarize, fmt } from '@/lib/util';
import { useT } from '@/lib/i18n';
// PayrollPanda-style summary: Net salaries + Total cost, then Employee contributions and Employer contributions.
// Totals are exact (added in whole sen) — never rounded to 5 sen / ringgit.
export default function PayrollSummary({ rows, title, status, note }: { rows: any[]; title: string; status?: string; note?: string }) {
  const { t } = useT(); const s = summarize(rows);
  const R = (label: string, v: number) => <div className="flex justify-between text-sm py-0.5"><span className="font-medium">{label}</span><span className="tabular-nums">RM {fmt(v)}</span></div>;
  return (<div className="card space-y-3">
    <div className="flex items-center justify-between"><div className="font-semibold">{title}</div>{status && <span className={`text-xs rounded-full px-2 py-0.5 text-white ${status === 'finalized' ? 'bg-green-600' : 'bg-amber-500'}`}>{t(status === 'finalized' ? 'Finalized' : 'Draft')}</span>}</div>
    <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 border-t pt-2">{t('Summary')}</div>
    <div className="grid grid-cols-2 gap-3"><div><div className="text-2xl font-bold tabular-nums">RM {fmt(s.net)}</div><div className="text-[11px] uppercase text-slate-500">{t('Net Salaries')}</div></div>
      <div><div className="text-2xl font-bold tabular-nums">RM {fmt(s.totalCost)}</div><div className="text-[11px] uppercase text-slate-500">{t('Total Cost')}</div></div></div>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div><div className="text-xs font-bold uppercase text-sky-500 mb-1">{t('Employee Contributions')}</div>{R(t('EPF'), s.ee.epf)}{R(t('SOCSO'), s.ee.socso)}{R(t('EIS'), s.ee.eis)}{R(t('PCB'), s.ee.pcb)}{s.ee.zakat > 0 && R(t('Zakat'), s.ee.zakat)}<div className="border-t mt-1 pt-1">{R(t('Total'), s.eeTotal)}</div></div>
      <div><div className="text-xs font-bold uppercase text-orange-400 mb-1">{t('Employer Contributions')}</div>{R(t('EPF'), s.er.epf)}{R(t('SOCSO'), s.er.socso)}{R(t('EIS'), s.er.eis)}{R(t('HRDF'), s.er.hrdf)}<div className="border-t mt-1 pt-1">{R(t('Total'), s.erTotal)}</div></div></div>
    <p className="text-[11px] text-slate-500">{note || ''}</p></div>);
}
