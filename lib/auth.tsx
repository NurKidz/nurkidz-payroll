'use client';
// App-wide session + company context. Every page reads { profile, company, branches, isAdmin } from useApp().
// Loading is defensive: each query's error is shown in plain words with the exact fix, instead of a blank/crashing page.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { envOk, supabase } from './supabase'; import { useT } from './i18n';
const Ctx = createContext<any>(null);
export const useApp = () => useContext(Ctx);

async function loadAll() {
  const { data: { session }, error: se } = await supabase.auth.getSession();
  if (se) return { fatal: 'Session: ' + se.message };
  if (!session) return { redirect: true };
  const email = session.user.email, uid = session.user.id;
  const pr = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle();
  if (pr.error) return { fatal: 'profiles: ' + pr.error.message };
  if (!pr.data) return { noProfile: true, email, uid };
  const co = await supabase.from('companies').select('*').eq('id', pr.data.company_id).maybeSingle();
  if (co.error) return { fatal: 'companies: ' + co.error.message };
  if (!co.data) return { fatal: 'companies: no company row is visible for this login (profiles.company_id does not match a company)' };
  const br = await supabase.from('branches').select('*').order('name');
  if (br.error) return { fatal: 'branches: ' + br.error.message };
  return { ok: true, profile: pr.data, company: co.data, branches: br.data || [], email };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [s, setS] = useState<any>({ loading: true }); const [branch, setBranch] = useState('all'); const r = useRouter(); const { t } = useT();
  const reload = useCallback(async () => {
    try { const x: any = await loadAll(); if (x.redirect) { r.replace('/login'); return; } setS({ loading: false, ...x }); }
    catch (e: any) { setS({ loading: false, fatal: String(e?.message || e) }); }
  }, []);
  useEffect(() => {
    reload();
    const { data: sub } = supabase.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') r.replace('/login'); });
    return () => sub.subscription.unsubscribe();
  }, []);
  const logout = async () => { await supabase.auth.signOut(); r.replace('/login'); };
  if (!envOk) return <div className="p-8 max-w-xl space-y-2"><h1 className="text-lg font-semibold">{t('Website is not connected to the database')}</h1><p className="text-sm">In Vercel → Project → Settings → Environment Variables, add <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, then <b>Redeploy</b>.</p></div>;
  if (s.loading) return <p className="p-8">{t('Loading…')}</p>;
  if (s.noProfile) return <div className="p-8 max-w-2xl space-y-3"><h1 className="text-lg font-semibold">{t('Your login has no profile yet')}</h1>
    <p className="text-sm">You are signed in as <b>{s.email}</b>, but this login is not linked to the company. In Supabase → SQL Editor run this (one time):</p>
    <pre className="bg-slate-900 text-slate-100 text-xs p-3 rounded overflow-x-auto select-all">{`insert into profiles (id, company_id, role, full_name)\nselect '${s.uid}', id, 'admin', 'Your Name' from companies limit 1;`}</pre>
    <div className="flex gap-2"><button className="btn" onClick={() => { setS({ loading: true }); reload(); }}>{t('I ran it — try again')}</button><button className="btn2" onClick={logout}>{t('Logout')}</button></div></div>;
  if (s.fatal) { const denied = /permission denied/i.test(s.fatal);
    return <div className="p-8 max-w-2xl space-y-3"><h1 className="text-lg font-semibold">{t('Could not load your data')}</h1>
      <p className="text-sm bg-red-50 border border-red-200 rounded p-2 break-words">{s.fatal}</p>
      {denied ? <p className="text-sm">This means the database has not given the website permission to read its tables. In Supabase → SQL Editor, open <code>supabase/fix_permissions.sql</code> from the project, paste <b>all</b> of it, press <b>Run</b>, then press <b>Try again</b>. It is safe to run more than once and does not delete data.</p>
        : <p className="text-sm">Send this message to your developer. If it mentions <code>company_id</code>, check that <code>profiles.company_id</code> points to a row in <code>companies</code>.</p>}
      <div className="flex gap-2"><button className="btn" onClick={() => { setS({ loading: true }); reload(); }}>{t('Try again')}</button><button className="btn2" onClick={logout}>{t('Logout')}</button></div></div>; }
  return <Ctx.Provider value={{ ...s, branch, setBranch, reload, isAdmin: s.profile.role === 'admin' }}>{children}</Ctx.Provider>;
}
