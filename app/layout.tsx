import './globals.css';
import { LangProvider } from '@/lib/i18n';
export const metadata = {
  title: 'NUR KIDZ Payroll',
  icons: { icon: '/logo_nurkidz.jpg', apple: '/icons/apple-touch-icon.png' },
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Nurkidz Payroll', statusBarStyle: 'default' },
};
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#4f46e5' };
export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body className="bg-slate-50 text-slate-900"><LangProvider>{children}</LangProvider></body></html>;
}
