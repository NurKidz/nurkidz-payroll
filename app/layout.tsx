import './globals.css';
import { LangProvider } from '@/lib/i18n';
export const metadata = { title: 'NUR KIDZ Payroll', icons: { icon: '/logo_nurkidz.jpg' } };
export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body className="bg-slate-50 text-slate-900"><LangProvider>{children}</LangProvider></body></html>;
}
