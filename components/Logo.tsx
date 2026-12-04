'use client';
import { useState } from 'react';
// NUR KIDZ logo. File must be at  public/logo_nurkidz.jpg  in the repo. If it is missing, the text fallback is shown instead (no broken image).
export default function Logo({ className = 'h-12 w-auto', fallback }: { className?: string; fallback?: React.ReactNode }) {
  const [bad, setBad] = useState(false);
  if (bad) return <>{fallback ?? null}</>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/logo_nurkidz.jpg" alt="NUR KIDZ" className={className} onError={() => setBad(true)} />;
}
