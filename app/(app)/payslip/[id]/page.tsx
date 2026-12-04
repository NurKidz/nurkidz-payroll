'use client';
import { useEffect, useState } from 'react'; import { useParams } from 'next/navigation';
import { useApp } from '@/lib/auth'; import { supabase } from '@/lib/supabase'; import { fmt, ringgitWords } from '@/lib/util'; import { useT } from '@/lib/i18n'; import Logo from '@/components/Logo';
export default function Payslip() {
  const { id } = useParams() as any; const { company, branches } = useApp(); const { t, months, lang } = useT(); const [p, setP] = useState<any>(null); const [ytd, setYtd] = useState<any>({});
  useEffect(() => { (async () => {
    const { data } = await supabase.from('payslips').select('*, employees(*), payroll_runs(period_year,period_month,status)').eq('id', id).maybeSingle(); setP(data || false); if (!data) return;
    const { data: all } = await supabase.from('payslips').select('gross,epf_ee,socso_ee,eis_ee,pcb,payroll_runs!inner(period_year,period_month)').eq('employee_id', data.employee_id).eq('payroll_runs.period_year', data.payroll_runs.period_year).lte('payroll_runs.period_month', data.payroll_runs.period_month);
    const s = (k: string) => (all || []).reduce((a: number, x: any) => a + +x[k], 0); setYtd({ g: s('gross'), epf: s('epf_ee'), so: s('socso_ee'), eis: s('eis_ee'), pcb: s('pcb') });
  })(); }, [id]);
  if (p === null) return <p>{t('Loading…')}</p>;
  if (p === false || !p.employees || !p.payroll_runs) return <p>{t('Payslip not found, or you do not have access to it.')}</p>;
  const e = p.employees, br = branches.find((b: any) => b.id === e.branch_id); const per = p.payroll_runs;
  const last = new Date(per.period_year, per.period_month, 0).getDate(); const erTotal = Math.round((+p.epf_er + +p.socso_er + +p.eis_er + +p.hrdf) * 100) / 100;
  const R = (a: string, b: any) => <tr><td>{t(a)}</td><td className="text-right">{fmt(b)}</td></tr>;
  return (<div className="max-w-3xl mx-auto"><button className="btn no-print mb-3" onClick={() => window.print()}>{t('Print / Save as PDF')}</button>
    <div className="bg-white border p-6 text-sm relative"><div className="absolute right-4 top-4 text-xs border px-2 py-0.5 text-slate-500">{t('CONFIDENTIAL')}</div>
      <div className="border-b pb-2 mb-3 flex items-start gap-3"><Logo className="h-16 w-auto object-contain shrink-0" /><div><div className="text-lg font-bold">{company.name} ({company.reg_no})</div><div>{br?.name} {br?.address || company.address}</div>
        <div className="font-semibold mt-1">{t('PAYSLIP')} — {months[per.period_month - 1]} {per.period_year} (01/{String(per.period_month).padStart(2, '0')} – {last}/{String(per.period_month).padStart(2, '0')}/{per.period_year})</div></div></div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-0.5 mb-3">{[['Name', e.full_name], ['Employee ID', e.employee_code], ['NRIC/Passport', e.id_number], ['Position', e.position], ['Branch', br?.name], ['EPF No.', e.epf_no], ['LHDN/PCB No.', e.pcb_no], ['Bank', e.bank_name], ['Account Holder', e.bank_account_name], ['Account No.', e.bank_account_no]].map(([a, b]) => <div key={a}><span className="text-slate-500">{t(a)}: </span>{b}</div>)}</div>
      <div className="grid grid-cols-2 gap-4"><table className="w-full"><thead><tr><th colSpan={2}>{t('Earnings (RM)')}</th></tr></thead><tbody>{R('Basic Salary', p.basic)}{R('Overtime / Allowances / Incentives', p.additions)}{R('Unpaid Leave', -p.unpaid_leave)}<tr className="font-bold"><td>{t('Total Gross Pay')}</td><td className="text-right">{fmt(p.gross)}</td></tr></tbody></table>
        <table className="w-full"><thead><tr><th colSpan={2}>{t('Deductions (RM)')}</th></tr></thead><tbody>{R('EPF (Employee)', p.epf_ee)}{R('SOCSO (Employee)', p.socso_ee)}{R('EIS (Employee)', p.eis_ee)}{R('PCB / MTD', p.pcb)}{R('Zakat', p.zakat)}{R('Other Deductions', p.other_deductions)}<tr className="font-bold"><td>{t('Total Deductions')}</td><td className="text-right">{fmt(+p.gross - +p.net_pay)}</td></tr></tbody></table></div>
      <div className="border-2 border-slate-800 p-3 my-3"><div className="text-lg font-bold">{t('NET PAY: RM {n}', { n: fmt(p.net_pay) })}</div><div className="text-xs">{ringgitWords(+p.net_pay, lang)}</div></div>
      <div className="border p-2 text-xs"><b>{t('Employer Contributions:')}</b> {t('EPF')} {fmt(p.epf_er)} · {t('SOCSO')} {fmt(p.socso_er)} · {t('EIS')} {fmt(p.eis_er)} · {t('HRDF (1%)')} {fmt(p.hrdf)} · <b>{t('Total')} {fmt(erTotal)}</b>
        <div className="mt-1"><b>{t('YTD:')}</b> {t('Gross')} {fmt(ytd.g)} · {t('EPF')} {fmt(ytd.epf)} · {t('SOCSO')} {fmt(ytd.so)} · {t('EIS')} {fmt(ytd.eis)} · {t('PCB')} {fmt(ytd.pcb)}</div></div>
      <p className="text-[10px] text-slate-500 mt-2">{t('This is a computer-generated payslip and does not require a signature.')}</p></div></div>);
}
