/**
 * Malaysian statutory payroll engine (EPF, SOCSO, EIS, HRDF, PCB/MTD).
 * Pure functions. All rates/caps live in `PayrollSettings`, which the app loads
 * from the `statutory_settings` table so Admin can edit them in the UI.
 */

export interface PayrollSettings {
  epf: { employeeRate: number; employerRateLow: number; employerRateHigh: number; employerThreshold: number;
         over60EmployeeRate: number; over60EmployerRate: number; stepLow: number; stepHigh: number; bracketSwitch: number };
  socso: { wageCap: number; employeeRate: number; employerRateCat1: number; employerRateCat2: number; bandWidth: number;
           /** Optional official PERKESO table (wins over the formula). Load it from Payroll Settings. */
           table?: { upTo: number; employeeCat1: number; employerCat1: number; employerCat2: number }[] };
  eis: { wageCap: number; employeeRate: number; employerRate: number };
  hrdfRate: number;
  unpaidLeaveDivisor: number; // default 26
  /** Overtime from the Attendance website: hourly rate = basic ÷ daysPerMonth ÷ hoursPerDay. restDayOtRate 0 = rest-day / holiday hours are NOT paid automatically. */
  attendance?: { daysPerMonth: number; hoursPerDay: number; otRate: number; restDayOtRate: number;
    /** false = overtime is NOT added to pay (hours are still shown). Set true when overtime is allowed again. */ otEnabled?: boolean;
    /** Employees whose Position contains this word are paid per day: basic ÷ internDivisor per day, deducted only for leave/MC and absent working days. */ internKeyword?: string; internDivisor?: number };
  pcb: { individualRelief: number; spouseRelief: number; childRelief: number; childTertiaryRelief: number;
         childOkuRelief: number; childOkuTertiaryRelief: number; epfReliefCap: number;
         lowIncomeRebate: number; rebateChargeableLimit: number;
         bands: { upTo: number; rate: number }[] };
}

export const DEFAULT_SETTINGS: PayrollSettings = {
  epf: { employeeRate: 0.11, employerRateLow: 0.13, employerRateHigh: 0.12, employerThreshold: 5000,
         over60EmployeeRate: 0, over60EmployerRate: 0.04, stepLow: 20, stepHigh: 100, bracketSwitch: 5000 },
  socso: { wageCap: 6000, employeeRate: 0.005, employerRateCat1: 0.0175, employerRateCat2: 0.0125, bandWidth: 100 },
  eis: { wageCap: 6000, employeeRate: 0.002, employerRate: 0.002 },
  hrdfRate: 0.01,
  unpaidLeaveDivisor: 26,
  attendance: { daysPerMonth: 26, hoursPerDay: 8, otRate: 1.5, restDayOtRate: 0, otEnabled: false, internKeyword: 'intern', internDivisor: 30 },
  pcb: { individualRelief: 9000, spouseRelief: 4000, childRelief: 2000, childTertiaryRelief: 8000,
         childOkuRelief: 6000, childOkuTertiaryRelief: 14000, epfReliefCap: 4000,
         lowIncomeRebate: 400, rebateChargeableLimit: 35000,
         // Resident rates — VERIFY against the current LHDN schedule before go-live.
         bands: [ {upTo:5000,rate:0},{upTo:20000,rate:.01},{upTo:35000,rate:.03},{upTo:50000,rate:.06},
                  {upTo:70000,rate:.11},{upTo:100000,rate:.19},{upTo:400000,rate:.25},{upTo:600000,rate:.26},
                  {upTo:2000000,rate:.28},{upTo:Infinity,rate:.30} ] },
};

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const EPS = 1e-9;
/** Round UP to the next 5 sen (PERKESO convention), tolerant of float noise. */
const up5sen = (n: number) => (Math.round((Math.ceil(n * 20 - EPS) / 20) * 100) / 100) || 0;

export const unpaidLeaveDeduction = (basic: number, days: number, s = DEFAULT_SETTINGS, divisor?: number) =>
  r2((basic / (divisor || s.unpaidLeaveDivisor)) * days);

/* ---------- EPF ---------- */
/** Upper limit of the KWSP Third-Schedule wage bracket (RM20 steps to 5k, RM100 above). */
export function epfBracketUpper(wage: number, s = DEFAULT_SETTINGS): number {
  if (wage <= 0) return 0;
  const { stepLow, stepHigh, bracketSwitch } = s.epf;
  if (wage <= bracketSwitch) return Math.ceil(wage / stepLow - EPS) * stepLow;
  return bracketSwitch + Math.ceil((wage - bracketSwitch) / stepHigh - EPS) * stepHigh;
}

export function calcEPF(
  wage: number,
  opts: { age: number; employeeRate?: number; voluntaryEmployeeRate?: number; voluntaryEmployerRate?: number; contributing?: boolean },
  s = DEFAULT_SETTINGS,
) {
  if (opts.contributing === false || wage <= 0) return { employee: 0, employer: 0 };
  const base = epfBracketUpper(wage, s);
  const over60 = opts.age >= 60;
  const empRate = (over60 ? s.epf.over60EmployeeRate : (opts.employeeRate ?? s.epf.employeeRate)) + (opts.voluntaryEmployeeRate ?? 0);
  const erRate = over60 ? s.epf.over60EmployerRate
    : wage <= s.epf.employerThreshold ? s.epf.employerRateLow : s.epf.employerRateHigh;
  return {
    employee: Math.ceil(base * empRate - EPS),
    employer: Math.ceil(base * (erRate + (opts.voluntaryEmployerRate ?? 0)) - EPS),
  };
}

/* ---------- SOCSO / EIS ---------- */
/** Band midpoint used by PERKESO tables (e.g. wage 2,100.01–2,200 → 2,150). */
function insuredWage(wage: number, cap: number, width: number) {
  const w = Math.min(wage, cap);
  return Math.ceil(w / width - EPS) * width - width / 2;
}

/** PERKESO official monthly contribution table (First Category employee/employer and Second Category employer), wage ceiling RM6,000. Used automatically while the SOCSO rates in Settings are the standard ones. */
const OFFICIAL_SOCSO = [
  { upTo: 30, employeeCat1: 0.10, employerCat1: 0.40, employerCat2: 0.30 },
  { upTo: 50, employeeCat1: 0.20, employerCat1: 0.70, employerCat2: 0.50 },
  { upTo: 70, employeeCat1: 0.30, employerCat1: 1.10, employerCat2: 0.80 },
  { upTo: 100, employeeCat1: 0.40, employerCat1: 1.50, employerCat2: 1.10 },
  { upTo: 140, employeeCat1: 0.60, employerCat1: 2.10, employerCat2: 1.50 },
  { upTo: 200, employeeCat1: 0.85, employerCat1: 2.95, employerCat2: 2.10 },
  { upTo: 300, employeeCat1: 1.25, employerCat1: 4.35, employerCat2: 3.10 },
  { upTo: 400, employeeCat1: 1.75, employerCat1: 6.15, employerCat2: 4.40 },
  { upTo: 500, employeeCat1: 2.25, employerCat1: 7.85, employerCat2: 5.60 },
  { upTo: 600, employeeCat1: 2.75, employerCat1: 9.65, employerCat2: 6.90 },
  { upTo: 700, employeeCat1: 3.25, employerCat1: 11.35, employerCat2: 8.10 },
  { upTo: 800, employeeCat1: 3.75, employerCat1: 13.15, employerCat2: 9.40 },
  { upTo: 900, employeeCat1: 4.25, employerCat1: 14.85, employerCat2: 10.60 },
  { upTo: 1000, employeeCat1: 4.75, employerCat1: 16.65, employerCat2: 11.90 },
  { upTo: 1100, employeeCat1: 5.25, employerCat1: 18.35, employerCat2: 13.10 },
  { upTo: 1200, employeeCat1: 5.75, employerCat1: 20.15, employerCat2: 14.40 },
  { upTo: 1300, employeeCat1: 6.25, employerCat1: 21.85, employerCat2: 15.60 },
  { upTo: 1400, employeeCat1: 6.75, employerCat1: 23.65, employerCat2: 16.90 },
  { upTo: 1500, employeeCat1: 7.25, employerCat1: 25.35, employerCat2: 18.10 },
  { upTo: 1600, employeeCat1: 7.75, employerCat1: 27.15, employerCat2: 19.40 },
  { upTo: 1700, employeeCat1: 8.25, employerCat1: 28.85, employerCat2: 20.60 },
  { upTo: 1800, employeeCat1: 8.75, employerCat1: 30.65, employerCat2: 21.90 },
  { upTo: 1900, employeeCat1: 9.25, employerCat1: 32.35, employerCat2: 23.10 },
  { upTo: 2000, employeeCat1: 9.75, employerCat1: 34.15, employerCat2: 24.40 },
  { upTo: 2100, employeeCat1: 10.25, employerCat1: 35.85, employerCat2: 25.60 },
  { upTo: 2200, employeeCat1: 10.75, employerCat1: 37.65, employerCat2: 26.90 },
  { upTo: 2300, employeeCat1: 11.25, employerCat1: 39.35, employerCat2: 28.10 },
  { upTo: 2400, employeeCat1: 11.75, employerCat1: 41.15, employerCat2: 29.40 },
  { upTo: 2500, employeeCat1: 12.25, employerCat1: 42.85, employerCat2: 30.60 },
  { upTo: 2600, employeeCat1: 12.75, employerCat1: 44.65, employerCat2: 31.90 },
  { upTo: 2700, employeeCat1: 13.25, employerCat1: 46.35, employerCat2: 33.10 },
  { upTo: 2800, employeeCat1: 13.75, employerCat1: 48.15, employerCat2: 34.40 },
  { upTo: 2900, employeeCat1: 14.25, employerCat1: 49.85, employerCat2: 35.60 },
  { upTo: 3000, employeeCat1: 14.75, employerCat1: 51.65, employerCat2: 36.90 },
  { upTo: 3100, employeeCat1: 15.25, employerCat1: 53.35, employerCat2: 38.10 },
  { upTo: 3200, employeeCat1: 15.75, employerCat1: 55.15, employerCat2: 39.40 },
  { upTo: 3300, employeeCat1: 16.25, employerCat1: 56.85, employerCat2: 40.60 },
  { upTo: 3400, employeeCat1: 16.75, employerCat1: 58.65, employerCat2: 41.90 },
  { upTo: 3500, employeeCat1: 17.25, employerCat1: 60.35, employerCat2: 43.10 },
  { upTo: 3600, employeeCat1: 17.75, employerCat1: 62.15, employerCat2: 44.40 },
  { upTo: 3700, employeeCat1: 18.25, employerCat1: 63.85, employerCat2: 45.60 },
  { upTo: 3800, employeeCat1: 18.75, employerCat1: 65.65, employerCat2: 46.90 },
  { upTo: 3900, employeeCat1: 19.25, employerCat1: 67.35, employerCat2: 48.10 },
  { upTo: 4000, employeeCat1: 19.75, employerCat1: 69.15, employerCat2: 49.40 },
  { upTo: 4100, employeeCat1: 20.25, employerCat1: 70.85, employerCat2: 50.60 },
  { upTo: 4200, employeeCat1: 20.75, employerCat1: 72.65, employerCat2: 51.90 },
  { upTo: 4300, employeeCat1: 21.25, employerCat1: 74.35, employerCat2: 53.10 },
  { upTo: 4400, employeeCat1: 21.75, employerCat1: 76.15, employerCat2: 54.40 },
  { upTo: 4500, employeeCat1: 22.25, employerCat1: 77.85, employerCat2: 55.60 },
  { upTo: 4600, employeeCat1: 22.75, employerCat1: 79.65, employerCat2: 56.90 },
  { upTo: 4700, employeeCat1: 23.25, employerCat1: 81.35, employerCat2: 58.10 },
  { upTo: 4800, employeeCat1: 23.75, employerCat1: 83.15, employerCat2: 59.40 },
  { upTo: 4900, employeeCat1: 24.25, employerCat1: 84.85, employerCat2: 60.60 },
  { upTo: 5000, employeeCat1: 24.75, employerCat1: 86.65, employerCat2: 61.90 },
  { upTo: 5100, employeeCat1: 25.25, employerCat1: 88.35, employerCat2: 63.10 },
  { upTo: 5200, employeeCat1: 25.75, employerCat1: 90.15, employerCat2: 64.40 },
  { upTo: 5300, employeeCat1: 26.25, employerCat1: 91.85, employerCat2: 65.60 },
  { upTo: 5400, employeeCat1: 26.75, employerCat1: 93.65, employerCat2: 66.90 },
  { upTo: 5500, employeeCat1: 27.25, employerCat1: 95.35, employerCat2: 68.10 },
  { upTo: 5600, employeeCat1: 27.75, employerCat1: 97.15, employerCat2: 69.40 },
  { upTo: 5700, employeeCat1: 28.25, employerCat1: 98.85, employerCat2: 70.60 },
  { upTo: 5800, employeeCat1: 28.75, employerCat1: 100.65, employerCat2: 71.90 },
  { upTo: 5900, employeeCat1: 29.25, employerCat1: 102.35, employerCat2: 73.10 },
  { upTo: 6000, employeeCat1: 29.75, employerCat1: 104.15, employerCat2: 74.40 },
];

export type SocsoCategory = 'CAT1' | 'CAT2' | 'NONE';
export function calcSOCSO(wage: number, cat: SocsoCategory, s = DEFAULT_SETTINGS) {
  if (cat === 'NONE' || wage <= 0) return { employee: 0, employer: 0 };
  const std = s.socso.wageCap === 6000 && s.socso.employeeRate === 0.005 && s.socso.employerRateCat1 === 0.0175 && s.socso.employerRateCat2 === 0.0125;
  const row = (s.socso.table ?? (std ? OFFICIAL_SOCSO : undefined))?.find(b => Math.min(wage, s.socso.wageCap) <= b.upTo);
  if (row) return cat === 'CAT1' ? { employee: row.employeeCat1, employer: row.employerCat1 } : { employee: 0, employer: row.employerCat2 };
  const iw = insuredWage(wage, s.socso.wageCap, s.socso.bandWidth);
  return cat === 'CAT1'
    ? { employee: up5sen(iw * s.socso.employeeRate), employer: up5sen(iw * s.socso.employerRateCat1) }
    : { employee: 0, employer: up5sen(iw * s.socso.employerRateCat2) };
}
/** Lindung 24 Jam (SKBBK): 0.75% of the band middle, paid by the employee only (RM6,000 ceiling). Rounded to the nearest 5 sen; an exact tie goes to the amount ending in 5 (matches PERKESO: 2,500 -> 18.35, 3,000 -> 22.15, 6,000 -> 44.65). */
export function calcSKBBK(wage: number, on: boolean, s = DEFAULT_SETTINGS) {
  if (!on || wage <= 0) return 0;
  const iw = insuredWage(wage, s.socso.wageCap, s.socso.bandWidth);
  const x = iw * ((s.socso as any).skbbkRate ?? 0.0075) * 20;
  let k = Math.round(x);
  if (Math.abs(x - Math.floor(x) - 0.5) < 1e-6) k = Math.floor(x) % 2 === 1 ? Math.floor(x) : Math.floor(x) + 1;
  return Math.round(k * 5) / 100;
}
export function calcEIS(wage: number, opts: { contributing: boolean; age: number }, s = DEFAULT_SETTINGS) {
  if (!opts.contributing || opts.age >= 60 || wage <= 0) return { employee: 0, employer: 0 };
  const iw = insuredWage(wage, s.eis.wageCap, s.socso.bandWidth);
  return { employee: r2(iw * s.eis.employeeRate), employer: r2(iw * s.eis.employerRate) };
}

/* ---------- HRDF ---------- */
export const calcHRDF = (subjectWages: number, subject = true, s = DEFAULT_SETTINGS) =>
  subject ? r2(subjectWages * s.hrdfRate) : 0;

/* ---------- PCB / MTD (LHDN computerised formula) ---------- */
export interface PCBInput {
  ytdGross: number;        // Y  – gross paid before this month
  ytdEpf: number;          // K  – EPF paid before this month
  currentGross: number;    // Y1
  currentEpf: number;      // K1
  remainingMonths: number; // n  – months left AFTER the current month
  spouseNotWorking: boolean;
  children: { under18?: boolean; tertiary?: boolean; oku?: boolean; share?: number }[];
  ytdSocsoEis?: number;    // employee SOCSO + EIS (+ Lindung 24 Jam) paid before this month; relief grows month by month, capped at RM350
  disabled?: boolean; spouseDisabled?: boolean;   // DU RM7,000 / SU RM6,000 (SU only when the spouse relief applies)
  otherRelief?: number;    // ΣLP + LP1 (SOCSO/EIS up to RM350, lifestyle, insurance, …)
  ytdZakat?: number; monthZakat?: number; ytdPcbPaid?: number;
}

export function taxOnChargeable(p: number, s = DEFAULT_SETTINGS): number {
  let tax = 0, prev = 0;
  for (const b of s.pcb.bands) {
    if (p > prev) tax += (Math.min(p, b.upTo) - prev) * b.rate;
    prev = b.upTo;
    if (p <= b.upTo) break;
  }
  return tax;
}

export function calcPCB(i: PCBInput, s = DEFAULT_SETTINGS) {
  const cap = s.pcb.epfReliefCap;
  const K = Math.min(i.ytdEpf, cap);
  const K1 = Math.min(i.currentEpf, Math.max(cap - K, 0));
  const n = i.remainingMonths;
  const K2 = n > 0 ? Math.min(Math.max((cap - K - K1) / n, 0), K1) : 0;
  const sumYK = i.ytdGross - K;                 // Σ(Y-K)
  const y1k1 = i.currentGross - K1;             // (Y1-K1)
  const y2 = (i.currentGross - K2) * n;         // Y2 - [K2 × n]; Y2 = Y1 estimated per remaining month
  const D = s.pcb.individualRelief;
  const S = i.spouseNotWorking ? s.pcb.spouseRelief : 0;
  // Child relief: under 18 -> RM2,000; 18+ in diploma/degree -> RM8,000; disabled -> RM6,000 (RM14,000 if studying). 18+ not studying -> none.
  const QC = i.children.reduce((a, c) =>
    a + (c.share ?? 1) * (c.oku ? (c.tertiary ? s.pcb.childOkuTertiaryRelief : s.pcb.childOkuRelief)
         : c.tertiary ? s.pcb.childTertiaryRelief : c.under18 ? s.pcb.childRelief : 0), 0);
  const DU = i.disabled ? ((s.pcb as any).disabledIndividualRelief ?? 7000) : 0;
  const SU = i.spouseDisabled && S > 0 ? ((s.pcb as any).disabledSpouseRelief ?? 6000) : 0;
  const P = sumYK + y1k1 + y2 - (D + S + DU + SU + QC + (i.otherRelief ?? 0));
  const chargeable = Math.max(P, 0);
  const rebate = chargeable <= s.pcb.rebateChargeableLimit ? s.pcb.lowIncomeRebate * (S > 0 ? 2 : 1) : 0;
  const annualTax = Math.max(taxOnChargeable(chargeable, s) - rebate - (i.ytdZakat ?? 0), 0);
  const remainingTax = Math.max(annualTax - (i.ytdPcbPaid ?? 0), 0);
  const raw = Math.max(remainingTax / (n + 1) - (i.monthZakat ?? 0), 0);
  // LHDN rule: cut the amount to whole sen first (83.4533 -> 83.45), then round UP to the next 5 sen (83.46 -> 83.50, 83.45 stays 83.45)
  const sen = Math.floor(raw * 100 + 1e-6) / 100;
  const out = up5sen(sen) + 0;
  return { P: r2(P), annualTax: r2(annualTax), pcb: out < 10 ? 0 : out };   // LHDN: monthly deduction under RM10 is not deducted
}

/* ---------- Monthly payslip ---------- */
export interface EmployeeCalcInput {
  basic: number; additions?: number; unpaidLeaveDays?: number; unpaidDivisor?: number; otherDeductions?: number;
  age: number; epfContributing?: boolean; epfEmployeeRate?: number;
  voluntaryEmployeeRate?: number; voluntaryEmployerRate?: number;
  period?: { year: number; month: number };   // pay month; Lindung 24 Jam is charged only from its start month
  socso: SocsoCategory; skbbk?: boolean; eisContributing: boolean; hrdfSubject: boolean;
  pcb: Omit<PCBInput, 'currentGross' | 'currentEpf' | 'monthZakat'>; zakat?: number;
}

export function calcMonthlyPayslip(e: EmployeeCalcInput, s = DEFAULT_SETTINGS) {
  const unpaid = unpaidLeaveDeduction(e.basic, e.unpaidLeaveDays ?? 0, s, e.unpaidDivisor);
  const gross = r2(e.basic + (e.additions ?? 0) - unpaid);
  const epf = calcEPF(gross, { age: e.age, employeeRate: e.epfEmployeeRate, voluntaryEmployeeRate: e.voluntaryEmployeeRate,
    voluntaryEmployerRate: e.voluntaryEmployerRate, contributing: e.epfContributing }, s);
  // SOCSO category is exactly what is set on the employee record. Lindung 24 Jam (SKBBK) is employee-paid and added to the employee SOCSO amount.
  const base = calcSOCSO(gross, e.socso, s);
  // Lindung 24 Jam started on 1 June 2026 (Settings: socso.skbbkFrom = 'YYYY-MM'); earlier months have no Lindung amount
  const from = String((s.socso as any).skbbkFrom ?? '2026-06').split('-').map(Number);
  const started = !e.period || e.period.year * 12 + e.period.month >= from[0] * 12 + (from[1] || 1);
  const skbbk = calcSKBBK(gross, !!e.skbbk && started, s);
  const socso = { employee: r2(base.employee + skbbk), employer: base.employer, skbbk };
  const eis = calcEIS(gross, { contributing: e.eisContributing, age: e.age }, s);
  const hrdf = calcHRDF(gross, e.hrdfSubject, s);
  // SOCSO/EIS relief (RM350 a year): the amount paid so far this year including this month, capped. Matches Payroll Panda month by month.
  const socsoCap = (s.pcb as any).socsoReliefCap ?? 350;
  const autoRelief = (s.pcb as any).socsoReliefAuto === false ? 0 : Math.min(socsoCap, (e.pcb.ytdSocsoEis ?? 0) + socso.employee + eis.employee);
  const { pcb } = calcPCB({ ...e.pcb, otherRelief: (e.pcb.otherRelief ?? 0) + autoRelief, currentGross: gross, currentEpf: epf.employee, monthZakat: e.zakat }, s);
  const totalDeductions = r2(epf.employee + socso.employee + eis.employee + pcb + (e.zakat ?? 0) + (e.otherDeductions ?? 0));
  return {
    gross, unpaidLeave: unpaid, epf, socso, eis, hrdf, pcb, zakat: e.zakat ?? 0, totalDeductions,
    netPay: r2(gross - totalDeductions),
    employerCost: r2(gross + epf.employer + socso.employer + eis.employer + hrdf),
  };
}
