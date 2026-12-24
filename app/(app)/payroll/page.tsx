'use client';
import { useEffect, useState } from 'react';
import { useApp } from '@/lib/auth'; import { supabase } from '@/lib/supabase';
import { calcMonthlyPayslip, DEFAULT_SETTINGS } from '@/lib/malaysia-payroll'; import { ageOn, fmt, loadSettings, sumMoney } from '@/lib/util'; import { useT } from '@/lib/i18n';
import PayrollSummary from '@/components/PayrollSummary';
// Numbers typed or pasted with commas or RM (for example 29,316.90 copied from Payroll Panda) are read correctly. Before, a comma made the box count as 0.
const num = (x: any) => Number(String(x ?? '').replace(/[^0-9.\-]/g, '')) || 0;
export default function Payroll() {
  const { isAdmin, company, branch } = useApp(); const { t, months } = useT(); const now = new Date();
  const [y, setY] = useState(now.getFullYear()), [m, setM] = useState(now.getMonth() + 1);
  const [emps, setEmps] = useState<any[]>([]), [inp, setInp] = useState<any>({}), [rows0, setRows] = useState<any[]>([]), [run, setRun] = useState<any>(null), [saved, setSaved] = useState<any[]>([]), [msg, setMsg] = useState(''), [att, setAtt] = useState<any[]>([]), [op, setOp] = useState<any>({}), [opShow, setOpShow] = useState(false);
  useEffect(() => { if (!isAdmin) return; (async () => {
    let q = supabase.from('employees').select('*').order('full_name'); if (branch !== 'all') q = q.eq('branch_id', branch);
    const { data } = await q; const start = new Date(y, m - 1, 1); const end = new Date(y, m, 0); setEmps((data || []).filter((e: any) => (!e.last_day || new Date(e.last_day) >= start) && (!e.start_date || new Date(e.start_date) <= end)));
    const { data: r } = await supabase.from('payroll_runs').select('*').eq('period_year', y).eq('period_month', m).is('branch_id', null).maybeSingle(); setRun(r); setRows([]); setMsg(''); setAtt([]); setInp((p: any) => Object.fromEntries(Object.entries(p).map(([k, v]: any) => { const { basic, ...rest } = v || {}; return [k, rest]; })));   // a typed Basic belongs to one month only
    const { data: ob } = await supabase.from('payroll_opening').select('*').eq('period_year', y); const o: any = {}; (ob || []).forEach((x: any) => { o[x.employee_id] = { g: String(+x.gross || ''), k: String(+x.epf || ''), p: String(+x.pcb || ''), z: String(+x.zakat || ''), s: String(+x.socso || ''), i: String(+x.eis || '') }; }); setOp(o);
    // Saved payslips of this month (so the summary shows even before pressing Calculate)
    if (r) { const { data: ps } = await supabase.from('payslips').select('*, employees(branch_id)').eq('run_id', r.id); setSaved((ps || []).filter((p: any) => branch === 'all' || p.employees?.branch_id === branch)); } else setSaved([]);
  })(); }, [y, m, branch, isAdmin]);
  const isIntern = (e: any, S: any) => { const kw = String(S?.attendance?.internKeyword ?? DEFAULT_SETTINGS.attendance!.internKeyword ?? '').trim().toLowerCase(); return !!kw && String(e.position || '').toLowerCase().includes(kw); };
  if (!isAdmin) return <p>{t('Admins only.')}</p>;
  const locked = run?.status === 'finalized';
  // Manual PCB: Admin may type a different PCB after Calculate and before Finalize; net pay follows.
  const rows = rows0.map((x: any) => { const o = inp[x.e.id]?.pcb; if (o === undefined || o === '' || isNaN(+o) || +o < 0) return { ...x, res0: x.res, edited: false };
    const v = Math.round(+o * 100) / 100, d = Math.round((v - x.res.pcb) * 100) / 100;
    return { ...x, res0: x.res, edited: d !== 0, res: { ...x.res, pcb: v, totalDeductions: Math.round((x.res.totalDeductions + d) * 100) / 100, netPay: Math.round((x.res.netPay - d) * 100) / 100 } }; });
  // Pull hours, overtime and leave from the Attendance website (same Supabase database). Rates come from Settings → Payroll Settings → "attendance".
  async function pullAttendance() {
    await supabase.rpc('att_payroll_link');   // re-link people added in either system since the last pull (ignored if 7_link_helper.sql is not run yet)
    const { data, error } = await supabase.rpc('att_payroll_pull', { p_year: y, p_month: m });
    if (error) { setMsg('Attendance sync: ' + error.message + (/att_payroll_pull|function/i.test(error.message) ? ' — run supabase/6_phase3.sql in Supabase first.' : '')); return; }
    const S = await loadSettings(company.id); const A = { ...DEFAULT_SETTINGS.attendance!, ...(S.attendance || {}) };
    const next: any = { ...inp }, sum: any[] = []; let n = 0, miss = 0;
    (data || []).forEach((a: any) => { const e = emps.find((x: any) => x.id === a.employee_id); if (!e) return; n++; if (a.any_missing) miss++;
      const hourly = +e.basic_salary / A.daysPerMonth / A.hoursPerDay;
      const otPay = A.otEnabled ? hourly * A.otRate * +a.ot_h + hourly * A.restDayOtRate * +(a.ot_rest_h || 0) : 0;   // overtime is paid only when otEnabled is true
      next[e.id] = { ...next[e.id], days: +a.unpaid_days ? String(a.unpaid_days) : '', add: otPay > 0 ? otPay.toFixed(2) : '' };
      sum.push({ id: e.id, name: e.full_name, worked: +a.worked_h, brk: +a.break_h, ot: +a.ot_h, rest: +(a.ot_rest_h || 0), days: +a.days_worked, unpaid: +a.unpaid_days, paid: +(a.paid_leave_days || 0), missing: !!a.any_missing, otPay }); });
    // Interns (Position contains the keyword): daily pay, deducted only for leave/MC and absent working days
    let internMsg = '';
    const kw = String(A.internKeyword || '').trim().toLowerCase();
    if (kw && emps.some((e: any) => String(e.position || '').toLowerCase().includes(kw))) {
      const ir = await supabase.rpc('att_payroll_intern', { p_year: y, p_month: m, p_keyword: kw });
      if (ir.error) internMsg = ' Intern deductions NOT filled: ' + ir.error.message + ' — run supabase/8_intern_pay.sql in Supabase first.';
      else { let k = 0; (ir.data || []).forEach((d: any) => { const e = emps.find((x: any) => x.id === d.employee_id); if (!e) return; k++;
        next[e.id] = { ...next[e.id], days: +d.deduct_days ? String(+d.deduct_days) : '', add: '' };
        const row = sum.find(r => r.id === e.id); const base = { id: e.id, name: e.full_name, worked: 0, brk: 0, ot: 0, rest: 0, paid: 0, missing: false, otPay: 0 };
        const upd = { ...(row || base), intern: true, days: +d.attended_days, unpaid: +d.deduct_days, leave: +d.leave_days, absent: +d.absent_days, otPay: 0 };
        if (row) Object.assign(row, upd); else sum.push(upd); });
        internMsg = ` Interns: ${k} person(s) paid per day (basic ÷ ${A.internDivisor || 30}); only leave/MC and absent working days are deducted.` + (y === new Date().getFullYear() && m === new Date().getMonth() + 1 ? ' This month is not finished yet, so pull again after the last working day.' : ''); } }
    const unl = emps.filter((e: any) => !(data || []).some((a: any) => a.employee_id === e.id)).map((e: any) => e.full_name);
    setInp(next); setRows([]); setAtt(sum);
    setMsg(`Attendance pulled for ${n} employee(s): unpaid leave days filled in. ` + (A.otEnabled ? `Overtime pay filled in (basic ÷ ${A.daysPerMonth} ÷ ${A.hoursPerDay} × ${A.otRate}).` : 'Overtime is OFF: hours are shown but no overtime pay is added.') + internMsg + (miss ? ` ${miss} person(s) have a missing clock-out in this month. Please check in Attendance.` : '') + (unl.length ? ` NOT LINKED to Attendance (no hours pulled): ${unl.slice(0, 8).join(', ')}${unl.length > 8 ? ` and ${unl.length - 8} more` : ''}. Give them the same IC number or exact name in both systems.` : '') + ' Check the figures, then press Calculate.');
  }
  // keepPcbFor: when only one person's Basic was edited, the other people's manually typed PCB stays
  async function calculate(nextInp?: any, keepPcbFor?: string) {
    const cur = nextInp || inp;
    if (!emps.length) { setMsg(t('No employees to calculate. Import employees first (Employees → Import).')); return; }
    setMsg('');
    if (Object.values(cur).some((v: any) => v?.pcb !== undefined)) setInp(Object.fromEntries(Object.entries(cur).map(([k, v]: any) => { if (keepPcbFor && k !== keepPcbFor) return [k, v]; const { pcb, ...rest } = v; return [k, rest]; })));
    else if (nextInp) setInp(nextInp);   // a new calculation starts from the calculated PCB again
    const S = await loadSettings(company.id);
    const { data: prev, error: pe } = await supabase.from('payslips').select('employee_id,gross,epf_ee,socso_ee,eis_ee,pcb,zakat,payroll_runs!inner(period_year,period_month)').eq('payroll_runs.period_year', y).lt('payroll_runs.period_month', m);
    if (pe) { setMsg('Could not read earlier payslips: ' + pe.message); return; }
    const ytd: any = {}; (prev || []).forEach((p: any) => { const o = (ytd[p.employee_id] ||= { g: 0, k: 0, p: 0, z: 0, se: 0 }); o.g += +p.gross; o.k += +p.epf_ee; o.p += +p.pcb; o.z += +p.zakat; o.se += (+p.socso_ee || 0) + (+p.eis_ee || 0); });
    // Opening balances (months paid before this system was used) are added to the saved payslips. If the table is not created yet, calculation still works without them.
    const { data: ob } = await supabase.from('payroll_opening').select('*').eq('period_year', y); (ob || []).forEach((x: any) => { const o = (ytd[x.employee_id] ||= { g: 0, k: 0, p: 0, z: 0, se: 0 }); o.g += +x.gross; o.k += +x.epf; o.p += +x.pcb; o.z += +x.zakat; o.se += (+x.socso || 0) + (+x.eis || 0); });
    // Salary history: the basic for this month is the latest row dated on or before the end of the month (falls back to the employee record if the table or rows do not exist)
    const { data: sh } = await supabase.from('salary_history').select('employee_id,effective_from,basic').order('effective_from'); const hist: any = {}; (sh || []).forEach((x: any) => (hist[x.employee_id] ||= []).push(x));
    const monthEnd = `${y}-${String(m).padStart(2, '0')}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
    const basicFor = (e: any) => { const h = hist[e.id]; if (!h?.length) return +e.basic_salary; let v = +h[0].basic; for (const r of h) if (String(r.effective_from).slice(0, 10) <= monthEnd) v = +r.basic; return v; };
    const changed = emps.filter((e: any) => basicFor(e) !== +e.basic_salary).length;
    const stale = emps.filter((e: any) => { const h = hist[e.id]; return h?.length && +h[h.length - 1].basic !== +e.basic_salary; }).map((e: any) => e.full_name);
    // Earlier months of this year missing for people who were already employed: PCB would be too high
    const firstOfMonth = `${y}-${String(m).padStart(2, '0')}-01`;
    const gaps = m > 1 ? emps.filter((e: any) => !(ytd[e.id]?.g > 0) && (!e.start_date || String(e.start_date).slice(0, 10) < `${y}-01-01` || String(e.start_date).slice(0, 10) < firstOfMonth && String(e.start_date).slice(0, 4) === String(y) && +String(e.start_date).slice(5, 7) < m)).map((e: any) => e.full_name) : [];
    const warn = [changed ? `${changed} employee(s) use a different basic salary this month from the Salary history (not the current amount on the employee record).` : '',
      stale.length ? `Salary history is out of date for: ${stale.slice(0, 6).join(', ')}${stale.length > 6 ? ` and ${stale.length - 6} more` : ''} (the latest history row differs from the salary on the employee record). Open the employee and fix the Salary history.` : '',
      gaps.length ? `No earlier months of ${y} are saved for: ${gaps.slice(0, 6).join(', ')}${gaps.length > 6 ? ` and ${gaps.length - 6} more` : ''}. PCB may be too high. Run and save the earlier months first, or enter Opening balances.` : ''].filter(Boolean).join(' ');
    if (warn) setMsg(warn);
    setRows(emps.map(e => { const i = cur[e.id] || {}; const t0 = ytd[e.id] || { g: 0, k: 0, p: 0, z: 0, se: 0 }; const bs0 = basicFor(e), ov = cur[e.id]?.basic; const bs = ov !== undefined && /\d/.test(String(ov)) && num(ov) >= 0 ? Math.round(num(ov) * 100) / 100 : bs0;   // HR may type a different Basic after Calculate (leaver / joiner part month)
      const kids = (e.children || []).map((c: any) => { const under18 = c.band ? c.band === 'Under 18' : (c.age ?? 0) < 18; return { under18, tertiary: !under18 && !!c.studying, oku: !!c.oku, share: (c.pcb_pct ?? 100) / 100 }; });
      const res = calcMonthlyPayslip({ basic: bs, additions: num(i.add), unpaidLeaveDays: num(i.days), unpaidDivisor: isIntern(e, S) ? (S.attendance?.internDivisor || DEFAULT_SETTINGS.attendance!.internDivisor) : undefined, otherDeductions: num(i.ded), age: ageOn(e.dob, new Date(y, m - 1, 28)), epfContributing: e.epf_contributing, epfEmployeeRate: +e.epf_employee_rate, voluntaryEmployeeRate: +e.epf_vol_employee_rate, voluntaryEmployerRate: +e.epf_vol_employer_rate, socso: e.socso_category, skbbk: !!e.non_employment_injury, period: { year: y, month: m }, eisContributing: e.eis_contributing, hrdfSubject: e.hrdf_subject, zakat: num(i.zakat),
        pcb: { ytdGross: t0.g, ytdEpf: t0.k, remainingMonths: 12 - m, otherRelief: +(e.tax_relief_other || 0), disabled: e.ability_status === 'Disabled', spouseDisabled: e.marital_status === 'Married' && e.spouse_ability === 'Disabled', spouseNotWorking: e.marital_status === 'Married' && /^(unemployed|not working|no)/i.test(String(e.spouse_employment || '')), children: kids, ytdPcbPaid: t0.p, ytdZakat: t0.z, ytdSocsoEis: t0.se } }, S);
      return { e, i, res, bs, bs0 }; }));
  }
  async function save(final: boolean) {
    let r = run; if (!r) { const { data, error } = await supabase.from('payroll_runs').insert({ company_id: company.id, period_year: y, period_month: m }).select().single(); if (error) { setMsg(error.message); return; } r = data; }
    const recs = rows.map(({ e, i, res, bs }: any) => ({ run_id: r.id, company_id: company.id, employee_id: e.id, basic: bs ?? e.basic_salary, additions: num(i.add), unpaid_leave: res.unpaidLeave, gross: res.gross, epf_ee: res.epf.employee, socso_ee: res.socso.employee, eis_ee: res.eis.employee, pcb: res.pcb, zakat: res.zakat, other_deductions: num(i.ded), net_pay: res.netPay, epf_er: res.epf.employer, socso_er: res.socso.employer, eis_er: res.eis.employer, hrdf: res.hrdf }));
    const { error } = await supabase.from('payslips').upsert(recs, { onConflict: 'run_id,employee_id' }); if (error) { setMsg(error.message); return; }
    if (final) { const { error: fe } = await supabase.from('payroll_runs').update({ status: 'finalized' }).eq('id', r.id); if (fe) { setMsg(fe.message); return; } r = { ...r, status: 'finalized' }; }
    setRun(r); setSaved(recs); setMsg(final ? t('Finalized — staff can now see their payslips.') : t('Draft saved.'));
  }
  const set = (id: string, k: string, v: string) => setInp({ ...inp, [id]: { ...inp[id], [k]: v } });
  // Basic edited after Calculate: everything on that payslip (gross, EPF, SOCSO, EIS, PCB, net) is calculated again from the new Basic.
  function commitBasic(id: string) {
    const v = inp[id]?.basic, row = rows0.find((x: any) => x.e.id === id); if (!row || v === undefined) return;
    if (v === '') { const n = { ...inp, [id]: { ...inp[id] } }; delete n[id].basic; calculate(n, id); return; }   // empty box = back to the normal Basic
    if (!/\d/.test(String(v)) || num(v) < 0) { setMsg(t('Basic must be a number of 0 or more.')); return; }
    if (Math.round(num(v) * 100) / 100 === row.bs) return;
    calculate(inp, id);
  }
  // Suggested part-month Basic for someone who joined or left inside this month (calendar days). HR can type any other amount.
  const part = (e: any, base: number) => { const ym = `${y}-${String(m).padStart(2, '0')}`, dim = new Date(y, m, 0).getDate();
    const s0 = e.start_date && String(e.start_date).slice(0, 7) === ym ? +String(e.start_date).slice(8, 10) : 1, l0 = e.last_day && String(e.last_day).slice(0, 7) === ym ? +String(e.last_day).slice(8, 10) : dim;
    if (s0 === 1 && l0 === dim) return null; const d = Math.max(0, l0 - s0 + 1); return { d, dim, amt: Math.round(base * d / dim * 100) / 100 }; };
  // payslip-shaped rows for the summary + totals: live calculation if present, else what is saved for this month
  const live = rows.map(({ res }) => ({ gross: res.gross, net_pay: res.netPay, epf_ee: res.epf.employee, socso_ee: res.socso.employee, eis_ee: res.eis.employee, pcb: res.pcb, zakat: res.zakat, epf_er: res.epf.employer, socso_er: res.socso.employer, eis_er: res.eis.employer, hrdf: res.hrdf }));
  const sumRows = live.length ? live : saved; const T = (k: string) => fmt(sumMoney(live, r => r[k]));
  async function saveOpening() {
    const recs = emps.map((e: any) => { const v = op[e.id] || {}; return { company_id: company.id, employee_id: e.id, period_year: y, gross: num(v.g), epf: num(v.k), pcb: num(v.p), zakat: num(v.z), socso: num(v.s), eis: num(v.i) }; });
    const { error } = await supabase.from('payroll_opening').upsert(recs, { onConflict: 'employee_id,period_year' });
    setMsg(error ? 'Opening balances NOT saved: ' + error.message + (/payroll_opening|relation/i.test(error.message) ? ' — run supabase/9_opening_balances.sql in Supabase first.' : '') : 'Opening balances saved. Press Calculate again.');
  }
  const setO = (id: string, k: string, v: string) => setOp({ ...op, [id]: { ...op[id], [k]: v } });
  const label = `${months[m - 1]} ${y}`;
  return (<div className="space-y-3"><div className="flex flex-wrap gap-2 items-center"><h1 className="text-xl font-semibold mr-auto">{t('Payroll — {month} {year}', { month: months[m - 1], year: y })} {run && <span className="text-sm text-slate-500">({t(run.status)})</span>}</h1>
    <select className="inp w-auto" value={m} onChange={e => setM(+e.target.value)}>{months.map((n, i) => <option key={i} value={i + 1}>{n}</option>)}</select>
    <input className="inp w-24" type="number" value={y} onChange={e => setY(+e.target.value)} />
    <button className="btn2" onClick={pullAttendance} disabled={locked}>{t('Pull from Attendance')}</button>
    <button className="btn" onClick={() => calculate()} disabled={locked}>{t('Calculate')}</button>
    <button className="btn2" onClick={() => save(false)} disabled={locked || !rows.length}>{t('Save draft')}</button>
    <button className="btn" onClick={() => confirm(t('Finalize? Staff will see payslips.')) && save(true)} disabled={locked || !rows.length}>{t('Finalize')}</button></div>
    {msg && <p className="text-sm">{msg}</p>}
    {m > 1 && <div className="card"><button className="text-sm font-semibold text-left w-full" onClick={() => setOpShow(!opShow)}>{opShow ? '▼' : '▶'} {t('Opening balances (January to the month before you started using this system)')}</button>
      {opShow && <><p className="text-xs text-slate-600 my-1">{t('PCB needs the total pay, EPF and PCB already paid earlier in the year. Months saved in this system are counted automatically. Type here only the months paid elsewhere (for example Payroll Panda). Copy the YTD figures from the last Payroll Panda payslip.')}</p>
        <div className="overflow-x-auto"><table className="w-full"><thead><tr><th>{t('Employee')}</th><th>{t('YTD Gross')}</th><th>{t('YTD EPF')}</th><th>{t('YTD PCB')}</th><th>{t('Zakat')}</th><th>{t('YTD SOCSO')}</th><th>{t('YTD EIS')}</th></tr></thead><tbody>
          {emps.map((e: any) => <tr key={e.id}><td>{e.full_name}</td>{['g', 'k', 'p', 'z', 's', 'i'].map(k => <td key={k}><input className="inp w-24" inputMode="decimal" disabled={locked} value={op[e.id]?.[k] || ''} onChange={ev => setO(e.id, k, ev.target.value)} /></td>)}</tr>)}</tbody></table></div>
        <button className="btn mt-2" onClick={saveOpening} disabled={locked}>{t('Save opening balances')}</button></>}</div>}
    {att.length > 0 && <div className="card overflow-x-auto"><b className="text-sm">{t('From the Attendance website')} — {label}</b><table className="w-full mt-1"><thead><tr><th>{t('Employee')}</th><th>{t('Days worked')}</th><th>{t('Worked h')}</th><th>{t('Break h')}</th><th>{t('Overtime h')}</th><th>{t('Rest-day / holiday h')}</th><th>{t('Paid leave days')}</th><th>{t('Unpaid leave days')}</th><th>{t('Overtime pay')}</th><th></th></tr></thead><tbody>
      {att.map(a => <tr key={a.id}><td>{a.name}</td><td>{a.days}</td><td>{a.worked}</td><td>{a.brk}</td><td>{a.ot}</td><td>{a.rest}</td><td>{a.paid}</td><td>{a.unpaid}{a.intern ? <span className="text-xs text-slate-500"> ({t('Intern')}: {a.leave} {t('leave')} + {a.absent} {t('absent')})</span> : ''}</td><td>{fmt(a.otPay)}</td><td>{a.missing ? <span className="text-amber-700 text-xs">{t('Missing clock-out')}</span> : ''}</td></tr>)}</tbody></table></div>}
    <div className="grid xl:grid-cols-[1fr_minmax(340px,420px)] gap-4 items-start">
      <div className="space-y-2"><div className="card overflow-x-auto"><table className="w-full"><thead><tr><th>{t('Employee')}</th><th>{t('Basic')}</th><th>{t('Unpaid days')}</th><th>{t('Additions')}</th><th>{t('Other ded.')}</th><th>{t('Zakat')}</th>{rows.length > 0 && <><th>{t('Gross')}</th><th>{t('EPF (Employee)')}</th><th>{t('SOCSO (Employee)')}</th><th>{t('EIS (Employee)')}</th><th>{t('PCB')}</th><th>{t('Net')}</th><th>{t('EPF (Employer)')}</th><th>{t('SOCSO (Employer)')}</th><th>{t('EIS (Employer)')}</th><th>{t('HRDF (Employer)')}</th><th>{t('ER cost')}</th></>}</tr></thead><tbody>
        {emps.map(e => { const r = rows.find(x => x.e.id === e.id)?.res; return <tr key={e.id}><td>{e.full_name}</td><td>{(() => { const r0 = rows0.find((x: any) => x.e.id === e.id); if (!r0 || locked) return fmt(r0?.bs ?? e.basic_salary); const sg = r0.bs === r0.bs0 ? part(e, r0.bs0) : null;
            return <div><input className={'inp w-24 ' + (r0.bs !== r0.bs0 ? 'border-amber-500 bg-amber-50' : '')} inputMode="decimal" title={t('Basic can be edited here after Calculate and before Finalize (for example when someone leaves part-way through the month). Clear the box to go back to {basic}.', { basic: fmt(r0.bs0) })} value={inp[e.id]?.basic !== undefined ? inp[e.id].basic : r0.bs.toFixed(2)} onChange={ev => set(e.id, 'basic', ev.target.value)} onBlur={() => commitBasic(e.id)} onKeyDown={ev => { if (ev.key === 'Enter') (ev.target as HTMLInputElement).blur(); }} />
              {sg && <div className="text-[11px] text-slate-500 whitespace-nowrap">{sg.d}/{sg.dim} {t('days')}: <button type="button" className="underline text-indigo-700" onClick={() => { const n = { ...inp, [e.id]: { ...inp[e.id], basic: sg.amt.toFixed(2) } }; setInp(n); calculate(n, e.id); }}>{t('use')} {fmt(sg.amt)}</button></div>}</div>; })()}</td>
          {['days', 'add', 'ded', 'zakat'].map(k => <td key={k}><input className="inp w-20" disabled={locked} value={inp[e.id]?.[k] || ''} onChange={ev => set(e.id, k, ev.target.value)} /></td>)}
          {r && <><td>{fmt(r.gross)}</td><td>{fmt(r.epf.employee)}</td><td>{fmt(r.socso.employee)}</td><td>{fmt(r.eis.employee)}</td><td><input className={'inp w-20 ' + (rows.find(x => x.e.id === e.id)?.edited ? 'border-amber-500 bg-amber-50' : '')} disabled={locked} inputMode="decimal" title={t('PCB can be edited here before you press Finalize. Clear the box to go back to the calculated amount.')} value={inp[e.id]?.pcb !== undefined ? inp[e.id].pcb : rows.find(x => x.e.id === e.id)?.res0.pcb.toFixed(2)} onChange={ev => set(e.id, 'pcb', ev.target.value)} onBlur={() => { if (inp[e.id]?.pcb === '') { const n = { ...inp, [e.id]: { ...inp[e.id] } }; delete n[e.id].pcb; setInp(n); } }} /></td><td className="font-medium">{fmt(r.netPay)}</td><td>{fmt(r.epf.employer)}</td><td>{fmt(r.socso.employer)}</td><td>{fmt(r.eis.employer)}</td><td>{fmt(r.hrdf)}</td><td>{fmt(r.employerCost)}</td></>}</tr>; })}</tbody>
        {rows.length > 0 && <tfoot><tr className="font-semibold bg-slate-50"><td>{t('Total')}</td><td colSpan={5}></td><td>{T('gross')}</td><td>{T('epf_ee')}</td><td>{T('socso_ee')}</td><td>{T('eis_ee')}</td><td>{T('pcb')}</td><td>{T('net_pay')}</td><td>{T('epf_er')}</td><td>{T('socso_er')}</td><td>{T('eis_er')}</td><td>{T('hrdf')}</td><td>{fmt(summarizeCost(live))}</td></tr></tfoot>}</table></div>
        <p className="text-xs text-slate-500">{t('Unpaid leave = Basic ÷ 26 × days. Rates are loaded from Settings → Payroll Settings. PCB can be edited in its box after Calculate and before Finalize (edited boxes turn yellow). Finalized payslips: Dashboard (staff) or Reports.')}</p>
        <p className="text-xs text-slate-500">{t('Someone leaving or joining part-way through the month: after Calculate, change the Basic box to the amount for the days worked (the suggestion under the box uses calendar days). EPF, SOCSO, EIS, PCB and net pay are calculated again from it. Do not also fill Unpaid days for the same days. The employee record and Salary history are not changed.')}</p></div>
      <div className="space-y-1">{live.length > 0 && <p className="text-xs text-indigo-700">{t('Live calculation (not saved yet)')}</p>}
        {sumRows.length ? <PayrollSummary rows={sumRows} title={`${t('Payroll')} ${label}`} status={live.length ? undefined : run?.status} note={t('Totals are exact sums of the employee amounts for {month} (no rounding).', { month: label })} /> : <div className="card text-sm text-slate-500">{t('Calculate to see the summary.')}</div>}</div></div></div>);
}
const summarizeCost = (live: any[]) => sumMoney(live, r => (+r.gross || 0) + (+r.epf_er || 0) + (+r.socso_er || 0) + (+r.eis_er || 0) + (+r.hrdf || 0));
