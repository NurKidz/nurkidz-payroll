// Report files for Payroll > Reports. Everything is built in the browser from saved payslips; nothing is written to the database.
import { Pdf, C, clean, money, dash } from './pdfkit';
import { summarize, sumMoney, ringgitWords } from './util';

export interface Ctx {
  company: any; branches: any[]; year: number; month: number; status: string; scope: string; logo: Uint8Array | null;
  ytd: Record<string, { g: number; epf: number; so: number; eis: number; pcb: number; zakat: number }>;
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const lastDay = (c: Ctx) => new Date(c.year, c.month, 0).getDate();
export const periodLabel = (c: Ctx) => `${MON[c.month - 1]} 01 ${c.year} - ${MON[c.month - 1]} ${lastDay(c)} ${c.year}`;
const stamp = () => { const d = new Date(); return `${String(d.getDate()).padStart(2, '0')} ${MON[d.getMonth()]} ${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const brName = (c: Ctx, e: any) => c.branches.find((b: any) => b.id === e.branch_id)?.name || '';
const byName = (rows: any[]) => [...rows].sort((a, b) => String(a.employees.full_name).localeCompare(String(b.employees.full_name)));
const statusText = (s: string) => (s === 'finalized' ? 'FINALIZED' : 'DRAFT');
const erSum = (p: any) => Math.round(((+p.epf_er || 0) + (+p.socso_er || 0) + (+p.eis_er || 0) + (+p.hrdf || 0)) * 100) / 100;

/** Common letterhead: colour bar, logo, company, document title, period and status. Returns the y where content can start. */
function letterhead(pdf: Pdf, pg: any, c: Ctx, title: string, sub: string, m = 28) {
  const W = pg.getWidth(); pdf.rect(pg, 0, 0, W, 6, C.teal); pdf.rect(pg, W * 0.62, 0, W * 0.38, 6, C.green);
  const lw = pdf.image(pg, m, 16, 38); const x = m + (lw ? lw + 10 : 0);
  pdf.text(pg, `${c.company.name || ''}${c.company.reg_no ? ` (${c.company.reg_no})` : ''}`, x, 18, { size: 13, font: 'b', color: C.navy });
  pdf.text(pg, pdf.fit(c.company.address || '', W - x - 190, 7.5), x, 35, { size: 7.5, color: C.grey });
  pdf.text(pg, title, m, 18, { size: 15, font: 'b', color: C.navy, align: 'r', w: W - 2 * m });
  pdf.text(pg, sub, m, 37, { size: 9, color: C.grey, align: 'r', w: W - 2 * m });
  pdf.hline(pg, m, W - m, 62, C.navy, 1);
  return 70;
}
function badge(pdf: Pdf, pg: any, c: Ctx, right: number, top: number) {
  const t = statusText(c.status), w = pdf.width(t, 7.5, 'b') + 14, fin = c.status === 'finalized';
  pdf.rect(pg, right - w, top, w, 13, fin ? C.ok : C.amber); pdf.text(pg, t, right - w, top + 3, { size: 7.5, font: 'b', color: C.white, align: 'c', w });
  const sc = pdf.fit(c.scope || '', 260, 8.5); pdf.text(pg, sc, right - w - 12 - pdf.width(sc, 8.5), top + 2.5, { size: 8.5, color: C.grey });
}

// ---------------------------------------------------------------- Payroll summary (landscape): all employees, then summary pages at the back
export async function payrollSummaryPdf(rowsIn: any[], c: Ctx) {
  const pdf = await Pdf.create(c.logo); const rows = byName(rowsIn), S = summarize(rows), m = 28;
  const showZakat = S.ee.zakat > 0, showOther = rows.some(p => +p.other_deductions > 0);
  type Col = { k: string; label: string; w: number; grp: 'e' | 'r' | '' };
  const cols: Col[] = [{ k: 'gross', label: 'GROSS', w: 64, grp: '' }, { k: 'pcb', label: 'PCB', w: 52, grp: 'e' }, { k: 'epf_ee', label: 'EPF', w: 52, grp: 'e' }, { k: 'socso_ee', label: 'SOCSO', w: 46, grp: 'e' }, { k: 'eis_ee', label: 'EIS', w: 40, grp: 'e' },
    ...(showZakat ? [{ k: 'zakat', label: 'ZAKAT', w: 46, grp: 'e' as const }] : []), { k: 'net_pay', label: 'NET', w: 66, grp: 'e' },
    { k: 'epf_er', label: 'EPF', w: 52, grp: 'r' }, { k: 'socso_er', label: 'SOCSO', w: 46, grp: 'r' }, { k: 'eis_er', label: 'EIS', w: 40, grp: 'r' }, { k: 'hrdf', label: 'HRDF', w: 44, grp: 'r' }, { k: 'cost', label: 'COST', w: 66, grp: 'r' }];
  const W = 841.89, H = 595.28, noW = 22, numW = cols.reduce((a, x) => a + x.w, 0), nameW = W - 2 * m - numW - noW; let x0 = m + noW + nameW; const cx: number[] = []; cols.forEach(cl => { cx.push(x0); x0 += cl.w; });
  const colX = (k: string) => cx[cols.findIndex(x => x.k === k)];
  const val = (p: any, k: string) => (k === 'cost' ? (+p.gross || 0) + erSum(p) : +p[k] || 0);
  const tot: any = { gross: S.gross, pcb: S.ee.pcb, epf_ee: S.ee.epf, socso_ee: S.ee.socso, eis_ee: S.ee.eis, zakat: S.ee.zakat, net_pay: S.net, epf_er: S.er.epf, socso_er: S.er.socso, eis_er: S.er.eis, hrdf: S.er.hrdf, cost: S.totalCost };
  let pg: any, top = 0;
  const head = (first: boolean) => {
    pg = pdf.page(true); top = letterhead(pdf, pg, c, 'PAYROLL SUMMARY', `Payroll ${periodLabel(c)}`, m); badge(pdf, pg, c, W - m, 46 + 0);
    // group band
    const eFirst = cols.findIndex(x => x.grp === 'e'), rFirst = cols.findIndex(x => x.grp === 'r');
    const eW = cols.filter(x => x.grp === 'e').reduce((a, x) => a + x.w, 0), rW = cols.filter(x => x.grp === 'r').reduce((a, x) => a + x.w, 0);
    pdf.rect(pg, cx[eFirst], top, eW, 13, C.sky); pdf.text(pg, 'EMPLOYEE CONTRIBUTIONS / DEDUCTIONS', cx[eFirst], top + 3.2, { size: 7, font: 'b', color: C.white, align: 'c', w: eW });
    pdf.rect(pg, cx[rFirst], top, rW, 13, C.amber); pdf.text(pg, 'EMPLOYER CONTRIBUTIONS', cx[rFirst], top + 3.2, { size: 7, font: 'b', color: C.white, align: 'c', w: rW });
    top += 13; pdf.rect(pg, m, top, W - 2 * m, 20, C.navy);
    pdf.text(pg, 'NO', m, top + 6.5, { size: 7.5, font: 'b', color: C.white, align: 'c', w: noW }); pdf.text(pg, 'EMPLOYEE NAME', m + noW + 4, top + 6.5, { size: 7.5, font: 'b', color: C.white });
    cols.forEach((cl, i) => pdf.text(pg, cl.label, cx[i], top + 6.5, { size: 7.5, font: 'b', color: C.white, align: 'r', w: cl.w - 5 }));
    top += 20;
    if (first) { pdf.rect(pg, m, top, W - 2 * m, 22, C.band, C.teal, 0.8); pdf.text(pg, `TOTAL  (${rows.length} employees)`, m + noW + 4, top + 7, { size: 8.5, font: 'b', color: C.navy });
      cols.forEach((cl, i) => pdf.text(pg, money(tot[cl.k]), cx[i], top + 7, { size: 8.5, font: 'b', color: C.navy, align: 'r', w: cl.w - 5 })); top += 22; }
  };
  head(true);
  rows.forEach((p, idx) => {
    const e = p.employees, subs: [string, number, string, any][] = [['Base salary', +p.basic, 'gross', C.grey]];
    if (+p.additions > 0) subs.push(['Additions / allowances / overtime', +p.additions, 'gross', C.grey]);
    if (+p.unpaid_leave > 0) subs.push(['Unpaid leave', -p.unpaid_leave, 'gross', C.red]);
    if (showOther && +p.other_deductions > 0) subs.push(['Other deductions', -p.other_deductions, 'net_pay', C.red]);
    const h = 24 + subs.length * 11.5 + 3;
    if (top + h > H - 40) head(false);
    if (idx % 2 === 0) pdf.rect(pg, m, top, W - 2 * m, h, C.zebra);
    pdf.text(pg, String(idx + 1), m, top + 6, { size: 7.5, color: C.grey, align: 'c', w: noW });
    pdf.text(pg, pdf.fit(e.full_name, nameW - 8, 8.5, 'b'), m + noW + 4, top + 4.5, { size: 8.5, font: 'b' });
    pdf.text(pg, pdf.fit([e.position, brName(c, e)].filter(Boolean).join('  |  '), nameW - 8, 7), m + noW + 4, top + 14.5, { size: 7, color: C.grey });
    cols.forEach((cl, i) => { const v = val(p, cl.k); pdf.text(pg, cl.k === 'gross' || cl.k === 'net_pay' || cl.k === 'cost' ? money(v) : dash(v), cx[i], top + 6, { size: 8, font: cl.k === 'net_pay' || cl.k === 'gross' || cl.k === 'cost' ? 'b' : 'r', color: cl.k === 'net_pay' ? C.teal : C.ink, align: 'r', w: cl.w - 5 }); });
    let y = top + 24;
    subs.forEach(([label, v, k, col]) => { pdf.text(pg, label, m + noW + 14, y, { size: 7, font: 'i', color: C.grey }); pdf.text(pg, money(v), colX(k), y, { size: 7, font: 'i', color: col, align: 'r', w: cols[cols.findIndex(x => x.k === k)].w - 5 }); y += 11.5; });
    top += h; pdf.hline(pg, m, W - m, top);
  });
  pdf.text(pg, 'All amounts in Ringgit Malaysia (RM). Totals are exact sums of the employee amounts (no rounding).', m, Math.min(top + 8, H - 52), { size: 7, font: 'i', color: C.grey });

  // ---- summary page(s) at the back
  const sp = pdf.page(true); let t = letterhead(pdf, sp, c, 'PAYROLL SUMMARY', `Payroll ${periodLabel(c)}`, m); badge(pdf, sp, c, W - m, 46);
  const kp: [string, string, any][] = [['EMPLOYEES', String(rows.length), C.teal], ['GROSS PAY', 'RM ' + money(S.gross), C.sky], ['NET SALARIES', 'RM ' + money(S.net), C.green], ['TOTAL COST TO COMPANY', 'RM ' + money(S.totalCost), C.amber]];
  const kw = (W - 2 * m - 3 * 12) / 4; kp.forEach(([l, v, col], i) => { const x = m + i * (kw + 12); pdf.rect(sp, x, t, kw, 52, C.white, C.line); pdf.rect(sp, x, t, 4, 52, col); pdf.text(sp, l, x + 14, t + 9, { size: 7.5, font: 'b', color: C.grey }); pdf.text(sp, v, x + 14, t + 25, { size: 15, font: 'b', color: C.navy }); });
  t += 68;
  const box = (x: number, w: number, title: string, color: any, lines: [string, number][], total: number, top0: number) => {
    pdf.rect(sp, x, top0, w, 18, color); pdf.text(sp, title, x + 10, top0 + 5.5, { size: 8.5, font: 'b', color: C.white }); let y = top0 + 18;
    lines.forEach(([l, v], i) => { if (i % 2 === 0) pdf.rect(sp, x, y, w, 18, C.zebra); pdf.text(sp, l, x + 10, y + 5, { size: 9 }); pdf.text(sp, 'RM ' + money(v), x, y + 5, { size: 9, align: 'r', w: w - 10 }); y += 18; });
    pdf.rect(sp, x, y, w, 20, C.band, C.line); pdf.text(sp, 'Total', x + 10, y + 6, { size: 9, font: 'b', color: C.navy }); pdf.text(sp, 'RM ' + money(total), x, y + 6, { size: 9.5, font: 'b', color: C.navy, align: 'r', w: w - 10 }); return y + 20;
  };
  const bw = (W - 2 * m - 16) / 2;
  const e1 = box(m, bw, 'EMPLOYEE CONTRIBUTIONS / DEDUCTIONS', C.sky, [['EPF', S.ee.epf], ['SOCSO', S.ee.socso], ['EIS', S.ee.eis], ['PCB (Monthly Tax Deduction)', S.ee.pcb], ...(S.ee.zakat > 0 ? [['Zakat', S.ee.zakat] as [string, number]] : [])], S.eeTotal, t);
  const e2 = box(m + bw + 16, bw, 'EMPLOYER CONTRIBUTIONS', C.amber, [['EPF', S.er.epf], ['SOCSO', S.er.socso], ['EIS', S.er.eis], ['HRDF', S.er.hrdf]], S.erTotal, t);
  t = Math.max(e1, e2) + 16;
  // branch table
  const bl = c.branches.map((b: any) => { const r = rows.filter(p => p.employees.branch_id === b.id); return { n: b.name, c: r.length, g: sumMoney(r, p => p.gross), net: sumMoney(r, p => p.net_pay), er: sumMoney(r, erSum) }; }).filter(x => x.c > 0);
  if (bl.length > 1 || (bl.length === 1 && c.branches.length > 1)) {
    pdf.text(sp, 'COST BY BRANCH', m, t, { size: 8.5, font: 'b', color: C.navy }); t += 14; const tw = W - 2 * m, bc = [tw * 0.34, tw * 0.1, tw * 0.14, tw * 0.14, tw * 0.14, tw * 0.14]; let x = m;
    pdf.rect(sp, m, t, tw, 17, C.navy); ['Branch', 'Staff', 'Gross', 'Net pay', 'Employer cost', 'Total cost'].forEach((l, i) => { pdf.text(sp, l, x + (i ? 0 : 8), t + 5, { size: 8, font: 'b', color: C.white, align: i ? 'r' : 'l', w: bc[i] - (i ? 8 : 0) }); x += bc[i]; }); t += 17;
    bl.forEach((b, k) => { x = m; if (k % 2 === 0) pdf.rect(sp, m, t, tw, 16, C.zebra); [b.n, String(b.c), money(b.g), money(b.net), money(b.er), money(b.g + b.er)].forEach((v, i) => { pdf.text(sp, v, x + (i ? 0 : 8), t + 4.5, { size: 8.5, align: i ? 'r' : 'l', w: bc[i] - (i ? 8 : 0) }); x += bc[i]; }); t += 16; });
    t += 14;
  }
  // statutory remittance table
  const rem: [string, string, number][] = [['EPF (KWSP)', 'Employee + employer, due by the 15th of next month', S.ee.epf + S.er.epf], ['SOCSO (PERKESO)', 'Employee + employer, due by the 15th of next month', S.ee.socso + S.er.socso], ['EIS (SIP)', 'Employee + employer, due by the 15th of next month', S.ee.eis + S.er.eis], ['PCB (LHDN)', 'CP39 remittance, due by the 15th of next month', S.ee.pcb], ['HRDF (PSMB)', 'Employer levy, due by the 15th of next month', S.er.hrdf]];
  if (t + 18 + rem.length * 15 + 110 < H - 40) {
    pdf.text(sp, 'STATUTORY PAYMENTS TO MAKE', m, t, { size: 8.5, font: 'b', color: C.navy }); t += 14; const tw = W - 2 * m;
    rem.forEach(([a, b, v], k) => { if (k % 2 === 0) pdf.rect(sp, m, t, tw, 15, C.zebra); pdf.text(sp, a, m + 8, t + 3.5, { size: 8.5, font: 'b' }); pdf.text(sp, b, m + 140, t + 3.5, { size: 8, color: C.grey }); pdf.text(sp, 'RM ' + money(v), m, t + 3.5, { size: 8.5, align: 'r', w: tw - 8 }); t += 15; });
    t += 12;
  }
  // sign-off
  const sy = Math.max(t, H - 40 - 62), sw = (W - 2 * m - 3 * 18) / 4; ['Prepared by (HR)', 'Checked by (HR Manager)', 'Approved by (Management)', 'Received by (Finance)'].forEach((l, i) => { const x = m + i * (sw + 18); pdf.hline(sp, x, x + sw, sy + 28, C.ink, 0.7); pdf.text(sp, l, x, sy + 32, { size: 7.5, font: 'b', color: C.navy }); pdf.text(sp, 'Name / Signature / Date', x, sy + 42, { size: 6.5, color: C.grey }); });
  pdf.footers(`CONFIDENTIAL  |  ${clean(c.company.name)}  |  Payroll ${LONG[c.month - 1]} ${c.year}  |  Generated ${stamp()}`);
  return pdf.doc.save();
}

// ---------------------------------------------------------------- Payslip (portrait, one page)
export async function payslipPdf(p: any, c: Ctx, pdfIn?: Pdf) {
  const pdf = pdfIn || await Pdf.create(c.logo), e = p.employees, pg = pdf.page(false), W = 595.28, m = 36; const br = c.branches.find((b: any) => b.id === e.branch_id);
  let t = letterhead(pdf, pg, c, 'PAYSLIP', `${LONG[c.month - 1]} ${c.year}`, m); pdf.rect(pg, W - m - 78, 46, 78, 13, C.white, C.red); pdf.text(pg, 'CONFIDENTIAL', W - m - 78, 49, { size: 7.5, font: 'b', color: C.red, align: 'c', w: 78 });
  pdf.rect(pg, m, t, W - 2 * m, 18, C.band); pdf.text(pg, `Pay period: 01/${String(c.month).padStart(2, '0')}/${c.year}  to  ${lastDay(c)}/${String(c.month).padStart(2, '0')}/${c.year}`, m + 8, t + 5, { size: 9, font: 'b', color: C.navy }); t += 28;
  const info: [string, string][] = [['Name', e.full_name], ['Employee ID', e.employee_code], ['NRIC / Passport', e.id_number], ['Position', e.position], ['Branch', br?.name || ''], ['EPF No.', e.epf_no], ['LHDN / PCB No.', e.pcb_no], ['Bank', e.bank_name], ['Account holder', e.bank_account_name], ['Account No.', e.bank_account_no]];
  const half = (W - 2 * m) / 2; info.forEach(([l, v], i) => { const x = m + (i % 2) * half, y = t + Math.floor(i / 2) * 16; pdf.text(pg, l, x, y, { size: 8, color: C.grey }); pdf.text(pg, pdf.fit(v || '-', half - 98, 9, 'b'), x + 88, y, { size: 9, font: 'b' }); });
  t += Math.ceil(info.length / 2) * 16 + 10;
  const tb = (x: number, w: number, title: string, color: any, lines: [string, number, any?][], totalLabel: string, total: number) => {
    pdf.rect(pg, x, t, w, 20, color); pdf.text(pg, title, x + 8, t + 6, { size: 8.5, font: 'b', color: C.white }); let y = t + 20;
    lines.forEach(([l, v, col], i) => { if (i % 2 === 0) pdf.rect(pg, x, y, w, 18, C.zebra); pdf.text(pg, l, x + 8, y + 5, { size: 8.5 }); pdf.text(pg, money(v), x, y + 5, { size: 8.5, color: col, align: 'r', w: w - 8 }); y += 18; });
    pdf.rect(pg, x, y, w, 20, C.band, C.line); pdf.text(pg, totalLabel, x + 8, y + 6, { size: 8.5, font: 'b', color: C.navy }); pdf.text(pg, money(total), x, y + 6, { size: 9, font: 'b', color: C.navy, align: 'r', w: w - 8 }); return y + 20;
  };
  const cw = (W - 2 * m - 14) / 2;
  const a = tb(m, cw, 'EARNINGS (RM)', C.teal, [['Basic salary', +p.basic], ['Overtime / allowances / incentives', +p.additions], ['Unpaid leave', -p.unpaid_leave, C.red]], 'Total gross pay', +p.gross);
  const d = tb(m + cw + 14, cw, 'DEDUCTIONS (RM)', C.amber, [['EPF (Employee)', +p.epf_ee], ['SOCSO (Employee)', +p.socso_ee], ['EIS (Employee)', +p.eis_ee], ['PCB / MTD', +p.pcb], ['Zakat', +p.zakat], ['Other deductions', +p.other_deductions]], 'Total deductions', Math.round((+p.gross - +p.net_pay) * 100) / 100);
  t = Math.max(a, d) + 14;
  pdf.rect(pg, m, t, W - 2 * m, 54, C.navy); pdf.text(pg, 'NET PAY', m + 14, t + 8, { size: 8.5, font: 'b', color: rgbLight() }); pdf.text(pg, 'RM ' + money(p.net_pay), m + 14, t + 19, { size: 17, font: 'b', color: C.white });
  pdf.text(pg, pdf.fit(ringgitWords(+p.net_pay), W - 2 * m - 28, 8, 'i'), m + 14, t + 40, { size: 8, font: 'i', color: rgbLight() }); t += 68;
  const er = erSum(p), y = c.ytd[p.employee_id] || { g: 0, epf: 0, so: 0, eis: 0, pcb: 0, zakat: 0 };
  pdf.rect(pg, m, t, W - 2 * m, 54, C.white, C.line); pdf.text(pg, 'EMPLOYER CONTRIBUTIONS', m + 10, t + 7, { size: 7.5, font: 'b', color: C.amber });
  pdf.text(pg, `EPF ${money(p.epf_er)}    SOCSO ${money(p.socso_er)}    EIS ${money(p.eis_er)}    HRDF ${money(p.hrdf)}    Total ${money(er)}`, m + 10, t + 19, { size: 8.5 });
  pdf.text(pg, 'YEAR TO DATE', m + 10, t + 33, { size: 7.5, font: 'b', color: C.sky }); pdf.text(pg, `Gross ${money(y.g)}    EPF ${money(y.epf)}    SOCSO ${money(y.so)}    EIS ${money(y.eis)}    PCB ${money(y.pcb)}`, m + 10, t + 44.5 - 2, { size: 8.5 });
  pdf.text(pg, 'This is a computer-generated payslip and does not require a signature.', m, t + 68, { size: 7.5, font: 'i', color: C.grey });
  if (!pdfIn) { pdf.footers(`CONFIDENTIAL  |  ${clean(c.company.name)}  |  Payslip ${LONG[c.month - 1]} ${c.year}  |  ${clean(e.full_name)}`); return pdf.doc.save(); }
}
import { rgb } from 'pdf-lib';
const rgbLight = () => rgb(0.78, 0.9, 0.93);

// ---------------------------------------------------------------- Generic portrait list report (payment schedule, CP39)
async function listPdf(c: Ctx, title: string, sub: string, heads: { l: string; w: number; r?: boolean }[], lines: string[][], totalRow: string[] | null, notes: string[]) {
  const pdf = await Pdf.create(c.logo), W = 595.28, H = 841.89, m = 36, tw = W - 2 * m; let pg: any, t = 0;
  const start = () => { pg = pdf.page(false); t = letterhead(pdf, pg, c, title, sub, m); badge(pdf, pg, c, W - m, 46);
    pdf.rect(pg, m, t, tw, 20, C.navy); let x = m; heads.forEach((h, i) => { pdf.text(pg, h.l, x + 5, t + 6, { size: 8, font: 'b', color: C.white, align: h.r ? 'r' : 'l', w: h.w - 10 }); x += h.w; }); t += 20; };
  start(); const row = (v: string[], k: number, bold = false) => { let x = m; if (!bold && k % 2 === 0) pdf.rect(pg, m, t, tw, 18, C.zebra); if (bold) pdf.rect(pg, m, t, tw, 20, C.band, C.teal, 0.8);
    v.forEach((s, i) => { pdf.text(pg, pdf.fit(s, heads[i].w - 10, 8.5, bold ? 'b' : 'r'), x + 5, t + (bold ? 6 : 5), { size: bold ? 9 : 8.5, font: bold ? 'b' : 'r', color: bold ? C.navy : C.ink, align: heads[i].r ? 'r' : 'l', w: heads[i].w - 10 }); x += heads[i].w; }); t += bold ? 20 : 18; };
  lines.forEach((l, k) => { if (t + 18 > H - 120) start(); row(l, k); });
  if (totalRow) { if (t + 20 > H - 100) start(); row(totalRow, 0, true); }
  t += 14; notes.forEach(n => { pdf.text(pg, n, m, t, { size: 7.5, font: 'i', color: C.grey }); t += 11; });
  const sy = Math.max(t + 16, H - 40 - 56); ['Prepared by', 'Approved by'].forEach((l, i) => { const x = m + i * (tw / 2 + 10); pdf.hline(pg, x, x + tw / 2 - 20, sy + 26, C.ink, 0.7); pdf.text(pg, l, x, sy + 30, { size: 7.5, font: 'b', color: C.navy }); });
  pdf.footers(`CONFIDENTIAL  |  ${clean(c.company.name)}  |  ${title}  |  Generated ${stamp()}`); return pdf.doc.save();
}
export function paymentSchedulePdf(rows: any[], c: Ctx) {
  const r = byName(rows); const tot = sumMoney(r, p => p.net_pay);
  return listPdf(c, 'PAYMENT SCHEDULE', `Salary ${LONG[c.month - 1]} ${c.year}`, [{ l: 'NO', w: 30 }, { l: 'EMPLOYEE', w: 170 }, { l: 'BANK', w: 90 }, { l: 'ACCOUNT NO.', w: 100 }, { l: 'NET PAY (RM)', w: 129.28, r: true }],
    r.map((p, i) => [String(i + 1), p.employees.full_name, p.employees.bank_name || '-', p.employees.bank_account_no || '-', money(p.net_pay)]), ['', `TOTAL (${r.length})`, '', '', money(tot)],
    ['Check each account number before sending the bank file.', ...(r.some(p => !p.employees.bank_account_no) ? ['Some employees have no bank account on file (shown as "-"). Add it in Employees.'] : [])]);
}
export function cp39Pdf(rows: any[], c: Ctx) {
  const r = byName(rows).filter(p => +p.pcb > 0), tot = sumMoney(r, p => p.pcb);
  return listPdf(c, 'CP39 - PCB REMITTANCE', `Monthly tax deduction (PCB) for ${LONG[c.month - 1]} ${c.year}`, [{ l: 'NO', w: 30 }, { l: 'TAX REF. NO. (PCB NO.)', w: 120 }, { l: 'NRIC / PASSPORT', w: 100 }, { l: 'EMPLOYEE NAME', w: 160 }, { l: 'PCB (RM)', w: 79.28, r: true }],
    r.map((p, i) => [String(i + 1), p.employees.pcb_no || '-', p.employees.id_number || '-', p.employees.full_name, money(p.pcb)]), ['', '', '', `TOTAL PCB (${r.length})`, money(tot)],
    [`Employer E number: ${c.company.lhdn_e_no || '-'}`, 'Pay to LHDN by the 15th of the following month. Employees with no PCB this month are not listed.', ...(r.some(p => !p.employees.pcb_no) ? ['Some employees have no tax reference number (shown as "-"). Add it in Employees.'] : [])]);
}
export function bankListPdf(rows: any[], c: Ctx) { return paymentSchedulePdf(rows, c); }

// ---------------------------------------------------------------- PCB calculation sheet (landscape)
export async function pcbCalcPdf(rowsIn: any[], c: Ctx) {
  const pdf = await Pdf.create(c.logo), rows = byName(rowsIn), W = 841.89, H = 595.28, m = 28, tw = W - 2 * m; let pg: any, t = 0;
  const cols = [{ l: 'NO', w: 26 }, { l: 'EMPLOYEE', w: 190 }, { l: 'GROSS', w: 66, r: 1 }, { l: 'EPF (EE)', w: 60, r: 1 }, { l: 'SOCSO + EIS', w: 66, r: 1 }, { l: 'ZAKAT', w: 52, r: 1 }, { l: 'PCB THIS MONTH', w: 84, r: 1 }, { l: 'YTD GROSS', w: 76, r: 1 }, { l: 'YTD PCB', w: 70, r: 1 }, { l: 'NET PAY', w: tw - 690, r: 1 }];
  const start = () => { pg = pdf.page(true); t = letterhead(pdf, pg, c, 'PCB CALCULATION SHEET', `Payroll ${periodLabel(c)}`, m); badge(pdf, pg, c, W - m, 46);
    pdf.rect(pg, m, t, tw, 20, C.navy); let x = m; cols.forEach(h => { pdf.text(pg, h.l, x + 4, t + 6.5, { size: 7.5, font: 'b', color: C.white, align: h.r ? 'r' : 'l', w: h.w - 8 }); x += h.w; }); t += 20; };
  start(); const line = (v: string[], k: number, bold = false) => { let x = m; if (bold) pdf.rect(pg, m, t, tw, 20, C.band, C.teal, 0.8); else if (k % 2 === 0) pdf.rect(pg, m, t, tw, 19, C.zebra);
    v.forEach((s, i) => { pdf.text(pg, pdf.fit(s, cols[i].w - 8, 8.5, bold ? 'b' : 'r'), x + 4, t + 5.5, { size: 8.5, font: bold || i === 6 ? 'b' : 'r', color: i === 6 ? C.teal : C.ink, align: cols[i].r ? 'r' : 'l', w: cols[i].w - 8 }); x += cols[i].w; }); t += bold ? 20 : 19; };
  rows.forEach((p, i) => { if (t + 19 > H - 70) start(); const y = c.ytd[p.employee_id] || { g: 0, pcb: 0 } as any; line([String(i + 1), p.employees.full_name, money(p.gross), money(p.epf_ee), money((+p.socso_ee || 0) + (+p.eis_ee || 0)), dash(p.zakat), money(p.pcb), money(y.g), money(y.pcb), money(p.net_pay)], i); });
  if (t + 20 > H - 70) start(); line(['', `TOTAL (${rows.length})`, money(sumMoney(rows, p => p.gross)), money(sumMoney(rows, p => p.epf_ee)), money(sumMoney(rows, p => (+p.socso_ee || 0) + (+p.eis_ee || 0))), money(sumMoney(rows, p => p.zakat)), money(sumMoney(rows, p => p.pcb)), '', '', money(sumMoney(rows, p => p.net_pay))], 0, true);
  t += 10; ['PCB is calculated from the year-to-date gross, EPF and SOCSO/EIS relief, zakat, marital status and children recorded for each employee (Settings > Payroll Settings holds the tax tables).', 'YTD figures include this month. A monthly PCB under RM10 is not deducted.'].forEach(n => { pdf.text(pg, n, m, t, { size: 7.5, font: 'i', color: C.grey }); t += 11; });
  pdf.footers(`CONFIDENTIAL  |  ${clean(c.company.name)}  |  PCB calculation ${LONG[c.month - 1]} ${c.year}  |  Generated ${stamp()}`); return pdf.doc.save();
}

// ---------------------------------------------------------------- Text / CSV files for the statutory portals (working layouts; always check against the portal before uploading)
const q = (s: any) => '"' + String(s ?? '').replace(/"/g, '""') + '"';
export const bankGiroCsv = (rows: any[], c: Ctx) => 'Name,Bank,Account No,Account Name,Amount,Reference\n' + byName(rows).map(p => [q(p.employees.full_name), q(p.employees.bank_name), q(p.employees.bank_account_no), q(p.employees.bank_account_name), (+p.net_pay).toFixed(2), q(`Salary ${MON[c.month - 1]}_${c.year}`)].join(',')).join('\n') + '\n';
export const epfCsv = (rows: any[]) => 'EPF No,NRIC / Passport,Member Name,Wages (RM),Employer (RM),Employee (RM)\n' + byName(rows).filter(p => +p.epf_ee > 0 || +p.epf_er > 0).map(p => [q(p.employees.epf_no), q(p.employees.id_number), q(p.employees.full_name), (+p.gross).toFixed(2), (+p.epf_er).toFixed(2), (+p.epf_ee).toFixed(2)].join(',')).join('\n') + '\n';
export const pcbTxt = (rows: any[]) => byName(rows).filter(p => +p.pcb > 0).map(p => [p.employees.pcb_no || '', p.employees.id_number || '', clean(p.employees.full_name), (+p.pcb).toFixed(2)].join('|')).join('\r\n') + '\r\n';
export const socsoEisTxt = (rows: any[]) => byName(rows).filter(p => +p.socso_ee > 0 || +p.socso_er > 0 || +p.eis_ee > 0 || +p.eis_er > 0).map(p => [p.employees.id_number || '', clean(p.employees.full_name), (+p.gross).toFixed(2), (+p.socso_er).toFixed(2), (+p.socso_ee).toFixed(2), (+p.eis_er).toFixed(2), (+p.eis_ee).toFixed(2)].join('|')).join('\r\n') + '\r\n';

/** File name from the employee's name: NAME.pdf (characters Windows does not allow are removed; same names get (2), (3)...) */
export function safeNames(rows: any[]) {
  const seen: Record<string, number> = {}; return rows.map(p => { const base = (String(p.employees.full_name || 'EMPLOYEE').replace(/[\\/:*?"<>|\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim() || 'EMPLOYEE'); const k = base.toLowerCase(); seen[k] = (seen[k] || 0) + 1; return (seen[k] > 1 ? `${base} (${seen[k]})` : base) + '.pdf'; });
}
export async function payslipZip(rows: any[], c: Ctx) {
  const JSZip = (await import('jszip')).default, zip = new JSZip(), r = byName(rows), names = safeNames(r);
  for (let i = 0; i < r.length; i++) zip.file(names[i], await payslipPdf(r[i], c) as Uint8Array);
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}
