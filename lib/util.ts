import { supabase } from './supabase';
import { DEFAULT_SETTINGS } from './malaysia-payroll';
export const fmt = (n: any) => Number(n || 0).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
export function ageOn(dob: string, on = new Date()) { if (!dob) return 30; const d = new Date(dob); let a = on.getFullYear() - d.getFullYear(); if (on < new Date(on.getFullYear(), d.getMonth(), d.getDate())) a--; return a; }
const O = ['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
const T = ['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
function w(n: number): string { if (n < 20) return O[n]; if (n < 100) return T[Math.floor(n/10)] + (n%10 ? ' ' + O[n%10] : ''); if (n < 1000) return O[Math.floor(n/100)] + ' Hundred' + (n%100 ? ' ' + w(n%100) : ''); return w(Math.floor(n/1000)) + ' Thousand' + (n%1000 ? ' ' + w(n%1000) : ''); }
const MY = ['Sifar','Satu','Dua','Tiga','Empat','Lima','Enam','Tujuh','Lapan','Sembilan'];
function wm(n: number): string {
  if (n < 10) return MY[n]; if (n === 10) return 'Sepuluh'; if (n === 11) return 'Sebelas'; if (n < 20) return MY[n - 10] + ' Belas';
  if (n < 100) return MY[Math.floor(n / 10)] + ' Puluh' + (n % 10 ? ' ' + MY[n % 10] : '');
  if (n < 200) return 'Seratus' + (n % 100 ? ' ' + wm(n % 100) : '');
  if (n < 1000) return MY[Math.floor(n / 100)] + ' Ratus' + (n % 100 ? ' ' + wm(n % 100) : '');
  if (n < 2000) return 'Seribu' + (n % 1000 ? ' ' + wm(n % 1000) : '');
  if (n < 1000000) return wm(Math.floor(n / 1000)) + ' Ribu' + (n % 1000 ? ' ' + wm(n % 1000) : '');
  return wm(Math.floor(n / 1000000)) + ' Juta' + (n % 1000000 ? ' ' + wm(n % 1000000) : '');
}
export function ringgitWords(a: number, lang: 'en' | 'ms' = 'en') {
  const r = Math.floor(a), s = Math.round((a - r) * 100);
  if (lang === 'ms') return 'Ringgit Malaysia ' + wm(r) + (s ? ' dan ' + wm(s) + ' Sen' : '') + ' Sahaja';
  return 'Ringgit Malaysia ' + (w(r) || 'Zero') + (s ? ' and ' + w(s) + ' Sen' : '') + ' Only';
}
/** Exact money total: adds in whole sen, so there is NO rounding to 5 sen / 10 sen / ringgit and no floating-point drift (4999.75 stays 4999.75). */
export const sumMoney = (rows: any[], pick: (r: any) => any) => rows.reduce((a, r) => a + Math.round((+pick(r) || 0) * 100), 0) / 100;
/** Payroll-summary totals (Employee + Employer contributions) from payslip-shaped rows: {gross, net_pay, epf_ee, socso_ee, eis_ee, pcb, zakat, epf_er, socso_er, eis_er, hrdf}. */
export function summarize(rows: any[]) {
  const S = (k: string) => sumMoney(rows, r => r[k]);
  const ee = { epf: S('epf_ee'), socso: S('socso_ee'), eis: S('eis_ee'), pcb: S('pcb'), zakat: S('zakat') };
  const er = { epf: S('epf_er'), socso: S('socso_er'), eis: S('eis_er'), hrdf: S('hrdf') };
  const eeTotal = Math.round((ee.epf + ee.socso + ee.eis + ee.pcb + ee.zakat) * 100) / 100;
  const erTotal = Math.round((er.epf + er.socso + er.eis + er.hrdf) * 100) / 100;
  const gross = S('gross');
  return { count: rows.length, gross, net: S('net_pay'), ee, er, eeTotal, erTotal, totalCost: Math.round((gross + erTotal) * 100) / 100 };
}

export const jsonSafe = (o: any) => JSON.stringify(o, (_k, v) => (v === Infinity ? 1e15 : v), 2);
export async function loadSettings(companyId: string) {
  const { data } = await supabase.from('statutory_settings').select('settings').eq('company_id', companyId).maybeSingle();
  return data ? ({ ...DEFAULT_SETTINGS, ...data.settings } as typeof DEFAULT_SETTINGS) : DEFAULT_SETTINGS;
}
