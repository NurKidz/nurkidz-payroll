'use client';
// Extra details ("custom columns") such as "Husband name". Values are plain text. Used on My Profile and on the Employees edit window.
import { useState } from 'react'; import { useT } from '@/lib/i18n';
export default function CustomDetails({ value, onChange, title }: { value: Record<string, string> | null | undefined; onChange: (v: Record<string, string>) => void; title?: string }) {
  const { t } = useT(); const obj: Record<string, string> = value && typeof value === 'object' ? value : {};
  const [adding, setAdding] = useState(false), [k, setK] = useState(''), [v, setV] = useState(''), [err, setErr] = useState('');
  const keys = Object.keys(obj);
  const add = () => { const key = k.trim(); if (!key) { setErr(t('Write the name of the detail, for example Husband name.')); return; } if (key.length > 60) { setErr(t('The name is too long.')); return; }
    onChange({ ...obj, [key]: v.trim() }); setK(''); setV(''); setErr(''); setAdding(false); };
  return (<div className="space-y-2"><div className="flex items-center justify-between"><div className="text-xs font-semibold uppercase text-slate-500">{title || t('Extra details')}</div>
      <button type="button" className="btn2" onClick={() => setAdding(!adding)}>{adding ? t('Cancel') : t('+ Add new detail')}</button></div>
    {keys.length === 0 && !adding && <p className="text-xs text-slate-500">{t('No extra details yet. Press "+ Add new detail" to add one, for example Husband name.')}</p>}
    <div className="grid grid-cols-2 gap-2">{keys.map(key => <label key={key} className="text-xs">{key}
      <span className="flex gap-1"><input className="inp" value={obj[key] ?? ''} onChange={e => onChange({ ...obj, [key]: e.target.value })} />
        <button type="button" className="btn2" title={t('Remove')} aria-label={t('Remove')} onClick={() => { const n = { ...obj }; delete n[key]; onChange(n); }}>✕</button></span></label>)}</div>
    {adding && <div className="grid grid-cols-2 gap-2 items-end rounded border border-slate-200 p-2 bg-slate-50"><label className="text-xs">{t('Name of the detail')}<input className="inp" value={k} onChange={e => setK(e.target.value)} placeholder={t('e.g. Husband name')} /></label>
      <label className="text-xs">{t('Value')}<input className="inp" value={v} onChange={e => setV(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} /></label>
      <div className="col-span-2 flex items-center gap-2"><button type="button" className="btn" onClick={add}>{t('Add')}</button>{err && <span className="text-xs text-red-600">{err}</span>}</div></div>}
  </div>);
}
