'use client';
import { useEffect, useMemo, useState } from 'react'; import * as XLSX from 'xlsx'; import Link from 'next/link';
import { useApp } from '@/lib/auth'; import { supabase } from '@/lib/supabase'; import { fmt, sumMoney } from '@/lib/util'; import { useT } from '@/lib/i18n';
import PayrollSummary from '@/components/PayrollSummary';

type FileOut = { name: string; data: Uint8Array | string };
type Item = { id: string; label: string; ext: 'PDF' | 'CSV' | 'TXT' | 'XLS' | 'ZIP'; make: () => Promise<FileOut[]> };
const EXT_COLOR: Record<string, string> = { PDF: 'text-rose-600 border-rose-300', CSV: 'text-lime-700 border-lime-400', TXT: 'text-slate-600 border-slate-300', XLS: 'text-emerald-700 border-emerald-400', ZIP: 'text-orange-600 border-orange-300' };
const MIME: Record<string, string> = { pdf: 'application/pdf', csv: 'text/csv;charset=utf-8', txt: 'text/plain;charset=utf-8', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', zip: 'application/zip' };

function download(name: string, data: Uint8Array | string) {
  const ext = name.split('.').pop()!.toLowerCase(); const blob = new Blob([data as any], { type: MIME[ext] || 'application/octet-stream' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function deliver(files: FileOut[], bundleName: string) {   // one file: download it as it is. Several: put them in one ZIP.
  if (files.length === 1) return download(files[0].name, files[0].data);
  const JSZip = (await import('jszip')).default, z = new JSZip();
  files.forEach(f => z.file(f.name, f.data as any)); download(bundleName, await z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' }));
}

/** Search + tick list of employees. Select all only ticks the people the search is showing. */
function Picker({ rows, sel, setSel, branchName, t, withView }: { rows: any[]; sel: Record<string, boolean>; setSel: (s: Record<string, boolean>) => void; branchName: (e: any) => string; t: any; withView?: (p: any) => React.ReactNode }) {
  const [q, setQ] = useState('');
  const list = useMemo(() => { const s = q.trim().toLowerCase(); return [...rows].sort((a, b) => a.employees.full_name.localeCompare(b.employees.full_name)).filter(p => !s || `${p.employees.full_name} ${p.employees.employee_code} ${p.employees.position} ${branchName(p.employees)}`.toLowerCase().includes(s)); }, [rows, q]);
  const allOn = list.length > 0 && list.every(p => sel[p.id]), count = rows.filter(p => sel[p.id]).length;
  const toggleAll = () => { const n = { ...sel }; list.forEach(p => { n[p.id] = !allOn; }); setSel(n); };
  return (<div>
    <div className="flex flex-wrap items-center gap-2 mb-2">
      <input className="inp max-w-xs" type="search" placeholder={t('Search name, ID, position or branch')} value={q} onChange={e => setQ(e.target.value)} />
      <label className="flex items-center gap-2 text-sm font-medium cursor-pointer select-none"><input type="checkbox" className="h-4 w-4 accent-teal-700" checked={allOn} onChange={toggleAll} />{q ? t('Select all shown') : t('Select all')}</label>
      <span className="text-xs text-slate-500 ml-auto">{t('{n} selected of {total}', { n: count, total: rows.length })}</span></div>
    <div className="border rounded-lg max-h-[420px] overflow-y-auto divide-y bg-white">
      {list.length === 0 && <p className="p-4 text-sm text-slate-500">{t('No employee matches your search.')}</p>}
      {list.map(p => <label key={p.id} className={`flex items-center gap-3 px-3 py-2 cursor-pointer text-sm ${sel[p.id] ? 'bg-teal-50' : 'hover:bg-slate-50'}`}>
        <input type="checkbox" className="h-4 w-4 accent-teal-700 shrink-0" checked={!!sel[p.id]} onChange={() => setSel({ ...sel, [p.id]: !sel[p.id] })} />
        <span className="min-w-0 flex-1"><span className="font-medium block truncate">{p.employees.full_name}</span><span className="text-xs text-slate-500 block truncate">{[p.employees.employee_code, p.employees.position, branchName(p.employees)].filter(Boolean).join(' · ')}</span></span>
        <span className="tabular-nums text-right text-xs sm:text-sm">RM {fmt(p.net_pay)}</span>{withView?.(p)}</label>)}
    </div></div>);
}

export default function Reports() {
  const { isAdmin, branch, branches, company } = useApp(); const { t, months } = useT(); const n = new Date(); const [y, setY] = useState(n.getFullYear()), [m, setM] = useState(n.getMonth() + 1);
  const [rows, setRows] = useState<any[]>([]), [ytdRows, setYtdRows] = useState<any[]>([]), [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<'bank' | 'manual' | 'files' | 'indiv'>('files'), [ticks, setTicks] = useState<Record<string, boolean>>({ summary_pdf: true });
  const [selSlip, setSelSlip] = useState<Record<string, boolean>>({}), [selInd, setSelInd] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(''), [msg, setMsg] = useState('');
  useEffect(() => { if (!isAdmin) return; setLoaded(false); (async () => {
    const { data } = await supabase.from('payslips').select('*, employees(*), payroll_runs!inner(period_year,period_month,status)').eq('payroll_runs.period_year', y).eq('payroll_runs.period_month', m); setRows((data || []).filter((p: any) => p.employees && (branch === 'all' || p.employees.branch_id === branch)));
    const { data: yt } = await supabase.from('payslips').select('employee_id,gross,epf_ee,socso_ee,eis_ee,pcb,zakat,payroll_runs!inner(period_year,period_month)').eq('payroll_runs.period_year', y).lte('payroll_runs.period_month', m); setYtdRows(yt || []);
    setSelSlip({}); setSelInd({}); setMsg(''); setLoaded(true); })(); }, [y, m, branch, isAdmin]);
  if (!isAdmin) return <p>{t('Admins only.')}</p>;
  const S = (k: string) => sumMoney(rows, p => p[k]); const name = `${months[m - 1]}_${y}`; const label = `${months[m - 1]} ${y}`; const status = rows[0]?.payroll_runs?.status || 'draft';
  const brName = (e: any) => branches.find((b: any) => b.id === e.branch_id)?.name || '';
  const scope = branch === 'all' ? 'All branches' : (branches.find((b: any) => b.id === branch)?.name || '');

  // Spreadsheet column names stay in English on purpose (same files for banks / authorities whatever language the screen is in).
  const summaryRows = () => rows.map(p => ({ 'Employee Name': p.employees.full_name, Position: p.employees.position, Basic: +p.basic, Additions: +p.additions, Deductions: -p.unpaid_leave, Gross: +p.gross, Zakat: +p.zakat, PCB: +p.pcb, 'EPF (EE)': +p.epf_ee, 'SOCSO (EE)': +p.socso_ee, 'EIS (EE)': +p.eis_ee, 'EPF (ER)': +p.epf_er, 'SOCSO (ER)': +p.socso_er, 'EIS (ER)': +p.eis_er, HRDF: +p.hrdf, 'Net Pay': +p.net_pay }));
  const statRows = () => [{ Item: 'EPF Employee', RM: S('epf_ee') }, { Item: 'EPF Employer', RM: S('epf_er') }, { Item: 'SOCSO Employee', RM: S('socso_ee') }, { Item: 'SOCSO Employer', RM: S('socso_er') }, { Item: 'EIS Employee', RM: S('eis_ee') }, { Item: 'EIS Employer', RM: S('eis_er') }, { Item: 'HRDF', RM: S('hrdf') }, { Item: 'PCB', RM: S('pcb') }];
  const sheet = (data: any[], csv: boolean): Uint8Array | string => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), 'Sheet1'); return csv ? XLSX.write(wb, { bookType: 'csv', type: 'string' }) : new Uint8Array(XLSX.write(wb, { bookType: 'xlsx', type: 'array' })); };

  async function ctx() {
    let logo: Uint8Array | null = null; try { const r = await fetch('/logo_nurkidz.jpg'); if (r.ok) logo = new Uint8Array(await r.arrayBuffer()); } catch {}
    const ytd: any = {}; ytdRows.forEach((x: any) => { const o = (ytd[x.employee_id] ||= { g: 0, epf: 0, so: 0, eis: 0, pcb: 0, zakat: 0 }); o.g += +x.gross; o.epf += +x.epf_ee; o.so += +x.socso_ee; o.eis += +x.eis_ee; o.pcb += +x.pcb; o.zakat += +x.zakat; });
    return { company, branches, year: y, month: m, status, scope, logo, ytd };
  }
  const R = () => import('@/lib/reports');
  const only = (sel: Record<string, boolean>) => rows.filter(p => sel[p.id]);

  const bank: Item[] = [
    { id: 'giro_csv', label: t('Bank Giro'), ext: 'CSV', make: async () => [{ name: `Bank_Giro_${name}.csv`, data: (await R()).bankGiroCsv(rows, await ctx()) }] },
    { id: 'banklist_pdf', label: t('Bank Payment List'), ext: 'PDF', make: async () => { const r = await R(); return [{ name: `Bank_Payment_List_${name}.pdf`, data: await r.bankListPdf(rows, await ctx()) }]; } }];
  const manual: Item[] = [
    { id: 'sched_pdf', label: t('Payment Schedule'), ext: 'PDF', make: async () => { const r = await R(); return [{ name: `Payment_Schedule_${name}.pdf`, data: await r.paymentSchedulePdf(rows, await ctx()) }]; } },
    { id: 'epf_csv', label: t('EPF'), ext: 'CSV', make: async () => [{ name: `EPF_${name}.csv`, data: (await R()).epfCsv(rows) }] },
    { id: 'pcb_txt', label: t('PCB'), ext: 'TXT', make: async () => [{ name: `PCB_${name}.txt`, data: (await R()).pcbTxt(rows) }] },
    { id: 'socso_txt', label: t('SOCSO + EIS'), ext: 'TXT', make: async () => [{ name: `SOCSO_EIS_${name}.txt`, data: (await R()).socsoEisTxt(rows) }] }];
  const files: Item[] = [
    { id: 'cp39_pdf', label: 'CP39', ext: 'PDF', make: async () => { const r = await R(); return [{ name: `CP39_${name}.pdf`, data: await r.cp39Pdf(rows, await ctx()) }]; } },
    { id: 'summary_pdf', label: t('Payroll Summary'), ext: 'PDF', make: async () => { const r = await R(); return [{ name: `Payroll_Summary_${name}.pdf`, data: await r.payrollSummaryPdf(rows, await ctx()) }]; } },
    { id: 'summary_xls', label: t('Payroll Summary'), ext: 'XLS', make: async () => [{ name: `Payroll_Summary_${name}.xlsx`, data: sheet(summaryRows(), false) }] },
    { id: 'slips_zip', label: t('Payslips'), ext: 'ZIP', make: async () => [{ name: `Payslips_${name}.zip`, data: await (await R()).payslipZip(rows, await ctx()) }] },
    { id: 'pcbcalc_pdf', label: t('PCB Calculation'), ext: 'PDF', make: async () => { const r = await R(); return [{ name: `PCB_Calculation_${name}.pdf`, data: await r.pcbCalcPdf(rows, await ctx()) }]; } },
    { id: 'stat_csv', label: t('Statutory Contributions'), ext: 'CSV', make: async () => [{ name: `Statutory_${name}.csv`, data: sheet(statRows(), true) }] }];
  const groups: Record<string, { title: string; sub: string; items: Item[] }> = {
    bank: { title: t('BANK PAYMENT FILES'), sub: t('Upload to your bank to pay salaries, or print the list for the finance team.'), items: bank },
    manual: { title: t('MANUAL PAYMENT FILES'), sub: t('Upload files to individual statutory portals for submission and payment.'), items: manual },
    files: { title: t('PAYROLL FILES'), sub: t('Download payslips and other payroll records.'), items: files } };

  async function run(items: Item[]) {
    setMsg(''); setBusy('x');
    try { const out: FileOut[] = []; for (const it of items) out.push(...await it.make()); await deliver(out, `Payroll_Files_${name}.zip`); }
    catch (e: any) { setMsg(t('Could not create the file: ') + (e?.message || e)); } setBusy('');
  }
  const ready = rows.length > 0, active = tab === 'indiv' ? null : groups[tab], chosen = active ? active.items.filter(i => ticks[i.id]) : [];
  const allTab = !!active && active.items.every(i => ticks[i.id]);
  const setGroup = (on: boolean) => { const n = { ...ticks }; active!.items.forEach(i => { n[i.id] = on; }); setTicks(n); };

  const slipFiles = async (list: any[]): Promise<FileOut[]> => { const r = await R(), c = await ctx(); if (list.length === 1) { const [nm] = r.safeNames(list); return [{ name: nm, data: await r.payslipPdf(list[0], c) as Uint8Array }]; } return [{ name: `Payslips_${name}.zip`, data: await r.payslipZip(list, c) }]; };
  async function slipsOf(list: any[]) { if (!list.length) return; setMsg(''); setBusy('slip'); try { const f = await slipFiles(list); download(f[0].name, f[0].data); } catch (e: any) { setMsg(t('Could not create the file: ') + (e?.message || e)); } setBusy(''); }
  const nSlip = only(selSlip).length, nInd = only(selInd).length;
  const TabBtn = ({ k, text }: { k: typeof tab; text: string }) => <button onClick={() => setTab(k)} className={`px-4 py-3 text-sm font-semibold whitespace-nowrap border-b-2 ${tab === k ? 'border-indigo-700 text-indigo-800' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>{text}</button>;

  return (<div className="space-y-3"><div className="flex gap-2 items-center"><h1 className="text-xl font-semibold mr-auto">{t('Reports')}</h1>
    <select className="inp w-auto" value={m} onChange={e => setM(+e.target.value)}>{months.map((x, i) => <option key={i} value={i + 1}>{x}</option>)}</select><input className="inp w-24" type="number" value={y} onChange={e => setY(+e.target.value)} /></div>

    {loaded && !ready && <div className="card border-amber-300 bg-amber-50 text-sm"><b>{t('No payroll saved for {month} yet.', { month: label })}</b> {t('Go to Payroll, calculate and press Save draft (or Finalize). The downloads below then become available.')}</div>}

    <div className="card !p-0 overflow-hidden"><h2 className="px-4 pt-4 text-lg font-semibold">{t('Download files to make payments')}</h2>
      <div className="flex overflow-x-auto border-b mt-2 px-2"><TabBtn k="bank" text={t('Bank Payment')} /><TabBtn k="manual" text={t('Manual Payment')} /><TabBtn k="files" text={t('Payroll Files')} /><TabBtn k="indiv" text={t('Individual Payments')} /></div>
      {active && <div className="p-4 sm:p-6"><label className="flex items-start gap-3 cursor-pointer select-none"><input type="checkbox" className="h-5 w-5 mt-0.5 accent-teal-700" checked={allTab} onChange={e => setGroup(e.target.checked)} /><span><span className="font-bold block">{active.title}</span><span className="text-xs text-slate-500">{active.sub}</span></span></label>
        <div className="mt-3 ml-1 sm:ml-8 space-y-2.5">{active.items.map(i => <label key={i.id} className="flex items-center gap-3 cursor-pointer select-none"><input type="checkbox" className="h-5 w-5 accent-teal-700" checked={!!ticks[i.id]} onChange={e => setTicks({ ...ticks, [i.id]: e.target.checked })} />
          <span className={`text-[10px] font-bold border rounded px-1.5 py-0.5 w-10 text-center ${EXT_COLOR[i.ext]}`}>{i.ext}</span><span>{i.label}</span></label>)}</div></div>}
      {tab === 'indiv' && <div className="p-4 sm:p-6 space-y-3"><p className="text-sm text-slate-600">{t('Tick the employees, then download their payment files.')}</p>
        <Picker rows={rows} sel={selInd} setSel={setSelInd} branchName={brName} t={t} />
        <div className="flex flex-wrap gap-2"><button className="btn" disabled={!nInd || !!busy} onClick={async () => { setBusy('ind'); setMsg(''); try { const r = await R(), c = await ctx(), L = only(selInd); download(`Payment_Schedule_${name}.pdf`, await r.paymentSchedulePdf(L, c)); } catch (e: any) { setMsg(String(e?.message || e)); } setBusy(''); }}>{t('Payment Schedule (PDF)')}</button>
          <button className="btn2" disabled={!nInd || !!busy} onClick={async () => { setBusy('ind'); try { const r = await R(); download(`Bank_Giro_${name}.csv`, r.bankGiroCsv(only(selInd), await ctx())); } catch (e: any) { setMsg(String(e?.message || e)); } setBusy(''); }}>{t('Bank Giro (CSV)')}</button>
          <button className="btn2" disabled={!nInd || !!busy} onClick={() => slipsOf(only(selInd))}>{t('Payslips')} ({nInd})</button></div></div>}
      {active && <div className="border-t px-4 py-3 flex items-center justify-end gap-3 bg-slate-50"><span className="text-xs text-slate-500 mr-auto">{ready ? t('{n} file(s) selected', { n: chosen.length }) : ''}{chosen.length > 1 ? ' · ' + t('several files are downloaded together as one ZIP') : ''}</span>
        <button className="btn" disabled={!ready || !chosen.length || !!busy} onClick={() => run(chosen)}>{busy === 'x' ? t('Preparing…') : t('Download')}</button></div>}
      {msg && <p className="px-4 pb-3 text-sm text-red-600">{msg}</p>}</div>

    {ready && <div className="card !p-4"><div className="flex flex-wrap items-center gap-2 mb-1"><b className="text-lg">{t('Payslips')}</b><span className="text-xs text-slate-500">{t('Search an employee, tick one or many, then download. Each PDF is named after the employee (NAME.pdf).')}</span></div>
      <div className="flex flex-wrap gap-2 mb-3"><button className="btn" disabled={!nSlip || !!busy} onClick={() => slipsOf(only(selSlip))}>{busy === 'slip' ? t('Preparing…') : nSlip > 1 ? t('Download selected ({n}) as ZIP', { n: nSlip }) : t('Download selected ({n})', { n: nSlip })}</button>
        <button className="btn2" disabled={!!busy} onClick={() => slipsOf(rows)}>{t('Download all as ZIP')}</button></div>
      <Picker rows={rows} sel={selSlip} setSel={setSelSlip} branchName={brName} t={t} withView={p => <Link href={`/payslip/${p.id}`} onClick={e => e.stopPropagation()} className="text-xs text-indigo-600 underline shrink-0">{t('View')}</Link>} /></div>}

    {ready && <div className="max-w-xl"><PayrollSummary rows={rows} title={`${t('Payroll')} ${label}`} status={status} note={t('Totals are exact sums of the employee amounts for {month} (no rounding).', { month: label })} /></div>}
    {ready && <div className="card overflow-x-auto"><b>{t('Branch cost breakdown')}</b><table className="w-full"><thead><tr><th>{t('Branch')}</th><th>{t('Gross')}</th><th>{t('Employer statutory')}</th><th>{t('Total Cost')}</th></tr></thead><tbody>{branches.map((b: any) => { const r = rows.filter(p => p.employees.branch_id === b.id); const g = sumMoney(r, p => p.gross), e = sumMoney(r, p => (+p.epf_er || 0) + (+p.socso_er || 0) + (+p.eis_er || 0) + (+p.hrdf || 0)); return <tr key={b.id}><td>{b.name}</td><td>{fmt(g)}</td><td>{fmt(e)}</td><td>{fmt(g + e)}</td></tr>; })}</tbody></table></div>}
  </div>);
}
