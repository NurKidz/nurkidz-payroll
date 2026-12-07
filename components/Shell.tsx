'use client';
import Link from 'next/link'; import { usePathname, useRouter } from 'next/navigation'; import { useEffect, useState } from 'react';
import { useApp } from '@/lib/auth'; import { supabase } from '@/lib/supabase'; import { useT } from '@/lib/i18n';
import Logo from '@/components/Logo'; import LangSwitch from '@/components/LangSwitch';
export default function Shell({ children }: { children: React.ReactNode }) {
  const { isAdmin, profile, branches, branch, setBranch, company } = useApp(); const path = usePathname(); const r = useRouter(); const { t } = useT();
  const [open, setOpen] = useState(false), [menu, setMenu] = useState(false), [st, setSt] = useState(path.startsWith('/settings'));
  // Phones: the menu slides over the page and starts closed. Computers: it sits beside the page and starts open.
  const small = () => typeof window !== 'undefined' && window.innerWidth < 768;
  useEffect(() => { setOpen(!small()); }, []);
  useEffect(() => { if (small()) setOpen(false); }, [path]);
  const L = (h: string, x: string, sub = false) => <Link key={h} href={h} className={`block rounded px-3 py-2 text-sm ${sub ? 'ml-4' : ''} ${path.startsWith(h) ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-700'}`}>{t(x)}</Link>;
  return (<div className="flex min-h-screen">
    {open && <div className="no-print md:hidden fixed inset-0 z-30 bg-black/40" onClick={() => setOpen(false)} aria-hidden="true" />}
    <aside aria-label={t('Main menu')} className={`no-print w-64 md:w-56 bg-slate-900 p-3 space-y-1 shrink-0 fixed inset-y-0 left-0 z-40 overflow-y-auto transition-transform duration-200 md:static md:z-auto md:overflow-visible ${open ? 'translate-x-0' : '-translate-x-full md:hidden'}`}>
      <div className="bg-white rounded p-1.5 mb-2 flex justify-center"><Logo className="max-h-16 w-auto object-contain" fallback={<span className="font-semibold text-slate-900 px-2 py-1">{company?.name || t('Payroll')}</span>} /></div>
      <div className="text-white font-semibold px-3 pb-2 text-sm">{company?.name || t('Payroll')}</div>
      {L('/dashboard', 'Dashboard')}
      {isAdmin && <>{L('/employees', 'Employees')}{L('/payroll', 'Payroll')}{L('/forms', 'Forms')}{L('/reports', 'Reports')}</>}
      {L('/leave', 'Leave & Holiday')}
      {isAdmin && <><div className="flex"><Link href="/settings/company" onClick={() => setSt(true)} className={`flex-1 rounded px-3 py-2 text-sm ${path.startsWith('/settings') ? 'text-white font-medium' : 'text-slate-300 hover:bg-slate-700'}`}>{t('Settings')}</Link><button aria-label={t('Toggle settings menu')} onClick={() => setSt(!st)} className="rounded px-2 text-slate-300 hover:bg-slate-700">{st ? '▾' : '▸'}</button></div>
        {st && <>{L('/settings/company', 'Company Settings', true)}{L('/settings/payroll', 'Payroll Settings', true)}{L('/settings/integrations', 'Integrations', true)}{L('/settings/users', 'Manage Users', true)}</>}</>}
    </aside>
    <div className="flex-1 min-w-0 w-full">
      <header className="no-print flex items-center justify-between gap-2 bg-white border-b px-3 sm:px-4 py-2 sticky top-0 z-20">
        <button className="btn2" aria-label={t('Menu')} aria-expanded={open} onClick={() => setOpen(!open)}>☰</button>
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <LangSwitch />
          {isAdmin && <select className="inp w-auto max-w-[8.5rem] sm:max-w-none" value={branch} onChange={e => setBranch(e.target.value)}><option value="all">{t('All branches')}</option>{branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>}
          <div className="relative"><button className="btn2" onClick={() => setMenu(!menu)}><span aria-hidden="true">👤</span><span className="hidden sm:inline"> {profile.full_name || t('Me')}</span></button>
            {menu && <div className="absolute right-0 mt-1 w-40 bg-white border rounded shadow z-10">
              <Link href="/profile" className="block px-3 py-2 text-sm hover:bg-slate-100" onClick={() => setMenu(false)}>{t('My Profile')}</Link>
              <button className="block w-full text-left px-3 py-2 text-sm hover:bg-slate-100" onClick={async () => { await supabase.auth.signOut(); r.replace('/login'); }}>{t('Logout')}</button></div>}</div>
        </div></header>
      <main className="p-3 sm:p-4">{children}</main></div></div>);
}
