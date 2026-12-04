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
  attendance?: { daysPerMonth: number; hoursPerDay: number; otRate: number; restDayOtRate: number };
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
  attendance: { daysPerMonth: 26, hoursPerDay: 8, otRate: 1.5, restDayOtRate: 0 },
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

export const unpaidLeaveDeduction = (basic: number, days: number, s = DEFAULT_SETTINGS) =>
  r2((basic / s.unpaidLeaveDivisor) * days);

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

export type SocsoCategory = 'CAT1' | 'CAT2' | 'NONE';
export function calcSOCSO(wage: number, cat: SocsoCategory, s = DEFAULT_SETTINGS) {
  if (cat === 'NONE' || wage <= 0) return { employee: 0, employer: 0 };
  const row = s.socso.table?.find(b => Math.min(wage, s.socso.wageCap) <= b.upTo);
  if (row) return cat === 'CAT1' ? { employee: row.employeeCat1, employer: row.employerCat1 } : { employee: 0, employer: row.employerCat2 };
  const iw = insuredWage(wage, s.socso.wageCap, s.socso.bandWidth);
  return cat === 'CAT1'
    ? { employee: up5sen(iw * s.socso.employeeRate), employer: up5sen(iw * s.socso.employerRateCat1) }
    : { employee: 0, employer: up5sen(iw * s.socso.employerRateCat2) };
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
  const P = sumYK + y1k1 + y2 - (D + S + QC + (i.otherRelief ?? 0));
  const chargeable = Math.max(P, 0);
  const rebate = chargeable <= s.pcb.rebateChargeableLimit ? s.pcb.lowIncomeRebate * (S > 0 ? 2 : 1) : 0;
  const annualTax = Math.max(taxOnChargeable(chargeable, s) - rebate - (i.ytdZakat ?? 0), 0);
  const remainingTax = Math.max(annualTax - (i.ytdPcbPaid ?? 0), 0);
  const raw = Math.max(remainingTax / (n + 1) - (i.monthZakat ?? 0), 0);
  return { P: r2(P), annualTax: r2(annualTax), pcb: up5sen(raw) + 0 }; // LHDN rounds PCB to nearest 5 sen
}

/* ---------- Monthly payslip ---------- */
export interface EmployeeCalcInput {
  basic: number; additions?: number; unpaidLeaveDays?: number; otherDeductions?: number;
  age: number; epfContributing?: boolean; epfEmployeeRate?: number;
  voluntaryEmployeeRate?: number; voluntaryEmployerRate?: number;
  socso: SocsoCategory; eisContributing: boolean; hrdfSubject: boolean;
  pcb: Omit<PCBInput, 'currentGross' | 'currentEpf' | 'monthZakat'>; zakat?: number;
}

export function calcMonthlyPayslip(e: EmployeeCalcInput, s = DEFAULT_SETTINGS) {
  const unpaid = unpaidLeaveDeduction(e.basic, e.unpaidLeaveDays ?? 0, s);
  const gross = r2(e.basic + (e.additions ?? 0) - unpaid);
  const epf = calcEPF(gross, { age: e.age, employeeRate: e.epfEmployeeRate, voluntaryEmployeeRate: e.voluntaryEmployeeRate,
    voluntaryEmployerRate: e.voluntaryEmployerRate, contributing: e.epfContributing }, s);
  const socso = calcSOCSO(gross, e.socso, s);
  const eis = calcEIS(gross, { contributing: e.eisContributing, age: e.age }, s);
  const hrdf = calcHRDF(gross, e.hrdfSubject, s);
  const { pcb } = calcPCB({ ...e.pcb, currentGross: gross, currentEpf: epf.employee, monthZakat: e.zakat }, s);
  const totalDeductions = r2(epf.employee + socso.employee + eis.employee + pcb + (e.zakat ?? 0) + (e.otherDeductions ?? 0));
  return {
    gross, unpaidLeave: unpaid, epf, socso, eis, hrdf, pcb, zakat: e.zakat ?? 0, totalDeductions,
    netPay: r2(gross - totalDeductions),
    employerCost: r2(gross + epf.employer + socso.employer + eis.employer + hrdf),
  };
}
