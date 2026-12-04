'use client';
import { useEffect, useState } from 'react'; import Link from 'next/link';
import { useApp } from '@/lib/auth'; import { supabase } from '@/lib/supabase'; import { FORMS } from '@/lib/forms'; import { useT } from '@/lib/i18n';
export default function Forms() {
  const { isAdmin } = useApp(); const { t } = useT(); const [counts, setCounts] = useState<Record<string, number>>({}); const [err, setErr] = useState('');
  useEffect(() => { if (!isAdmin) return; supabase.from('form_files').select('section').then(({ data, error }) => { if (error) { setErr(error.message); return; } const c: any = {}; (data || []).forEach((r: any) => c[r.section] = (c[r.section] || 0) + 1); setCounts(c); }); }, [isAdmin]);
  if (!isAdmin) return <p>{t('Admins only.')}</p>;
  return (<div className="space-y-3"><h1 className="text-xl font-semibold">{t('Forms')}</h1><p className="text-sm text-slate-600">{t('Click a form to open its section and upload your completed or submitted files (PDF, Excel, Word, text, images). Monthly figures to prepare them are under Reports.')}</p>
    {err && <p className="text-sm bg-red-50 border border-red-200 text-red-700 rounded p-2">{err} {/relation|schema cache|does not exist/i.test(err) && '— run supabase/patch3_employees_forms.sql in Supabase first.'}</p>}
    <div className="grid md:grid-cols-2 gap-3">{FORMS.map(f => <Link key={f.slug} href={`/forms/${f.slug}`} className="card block hover:border-indigo-400 hover:shadow transition"><div className="flex justify-between"><b>{t(f.title)}</b><span className="text-xs bg-slate-100 rounded px-2 py-0.5">{t('{n} file(s)', { n: counts[f.slug] || 0 })}</span></div><div className="text-sm text-slate-500">{t(f.desc)}</div><div className="text-xs text-indigo-600 mt-1">{t('Open & upload →')}</div></Link>)}</div></div>);
}
