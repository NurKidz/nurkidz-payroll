'use client';
import Link from 'next/link'; import { usePathname, useRouter } from 'next/navigation'; import { useState } from 'react';
import { useApp } from '@/lib/auth'; import { supabase } from '@/lib/supabase'; import { useT } from '@/lib/i18n';
import Logo from '@/components/Logo'; import LangSwitch from '@/components/LangSwitch';
export default function Shell({ children }: { children: React.ReactNode }) {
  const { isAdmin, profile, branches, branch, setBranch, company } = useApp(); const path = usePathname(); const r = useRouter(); const { t } = useT();
  const [open, setOpen] = useState(true), [menu, setMenu] = useState(false), [st, setSt] = useState(path.startsWith('/settings'));
  const L = (h: string, x: string, sub = false) => <Link key={h} href={h} className={`block rounded px-3 py-2 text-sm ${sub ? 'ml-4' : ''} ${path.startsWith(h) ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-700'}`}>{t(x)}</Link>;
  return (<div className="flex min-h-screen">
    {open && <aside className="no-print w-56 bg-slate-900 p-3 space-y-1 shrink-0">
      <div className="bg-white rounded p-1.5 mb-2 flex justify-center"><Logo className="max-h-16 w-auto object-contain" fallback={<span className="font-semibold text-slate-900 px-2 py-1">{company?.name || t('Payroll')}</span>} /></div>
      <div className="text-white font-semibold px-3 pb-2 text-sm">{company?.name || t('Payroll')}</div>
      {L('/dashboard', 'Dashboard')}
      {isAdmin && <>{L('/employees', 'Employees')}{L('/payroll', 'Payroll')}{L('/forms', 'Forms')}{L('/reports', 'Reports')}</>}
      {L('/leave', 'Leave & Holiday')}
      {isAdmin && <><div className="flex"><Link href="/settings/company" onClick={() => setSt(true)} className={`flex-1 rounded px-3 py-2 text-sm ${path.startsWith('/settings') ? 'text-white font-medium' : 'text-slate-300 hover:bg-slate-700'}`}>{t('Settings')}</Link><button aria-label={t('Toggle settings menu')} onClick={() => setSt(!st)} className="rounded px-2 text-slate-300 hover:bg-slate-700">{st ? '▾' : '▸'}</button></div>
        {st && <>{L('/settings/company', 'Company Settings', true)}{L('/settings/payroll', 'Payroll Settings', true)}{L('/settings/integrations', 'Integrations', true)}{L('/settings/users', 'Manage Users', true)}</>}</>}
    </aside>}
    <div className="flex-1 min-w-0">
      <header className="no-print flex items-center justify-between bg-white border-b px-4 py-2">
        <button className="btn2" onClick={() => setOpen(!open)}>☰</button>
        <div className="flex items-center gap-3">
          <LangSwitch />
          {isAdmin && <select className="inp w-auto" value={branch} onChange={e => setBranch(e.target.value)}><option value="all">{t('All branches')}</option>{branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>}
          <div className="relative"><button className="btn2" onClick={() => setMenu(!menu)}>👤 {profile.full_name || t('Me')}</button>
            {menu && <div className="absolute right-0 mt-1 w-40 bg-white border rounded shadow z-10">
              <Link href="/profile" className="block px-3 py-2 text-sm hover:bg-slate-100" onClick={() => setMenu(false)}>{t('My Profile')}</Link>
              <button className="block w-full text-left px-3 py-2 text-sm hover:bg-slate-100" onClick={async () => { await supabase.auth.signOut(); r.replace('/login'); }}>{t('Logout')}</button></div>}</div>
        </div></header>
      <main className="p-4">{children}</main></div></div>);
}
