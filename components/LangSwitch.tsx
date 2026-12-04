'use client';
import { useT } from '@/lib/i18n';
// English / Bahasa Malaysia toggle (top-right of every page).
export default function LangSwitch() {
  const { lang, setLang, t } = useT();
  const b = (l: 'en' | 'ms', label: string) => <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l} className={`px-2.5 py-1 text-xs font-medium ${lang === l ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'}`}>{label}</button>;
  return <div role="group" aria-label={t('Language')} className="inline-flex overflow-hidden rounded border">{b('en', 'EN')}{b('ms', 'BM')}</div>;
}
