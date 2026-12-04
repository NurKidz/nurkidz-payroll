'use client';
import { useApp } from '@/lib/auth'; import { useT } from '@/lib/i18n';
export default function Leave() {
  const { company } = useApp(); const { t } = useT(); const url = company?.jibble_url || 'https://web.jibble.io/time-off/calendar';
  return (<div className="card max-w-lg space-y-3"><h1 className="text-xl font-semibold">{t('Leave & Holiday')}</h1><span className="text-xs bg-green-100 text-green-700 rounded px-2 py-0.5">{t('● Jibble reference link active')}</span>
    <p className="text-sm text-slate-600">{t('Leave is managed in Jibble. Use unpaid-leave days from Jibble when running payroll.')}</p><a className="btn inline-block" href={url} target="_blank" rel="noreferrer">{t('Open Jibble Time Off Calendar ↗')}</a></div>);
}
