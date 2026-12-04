// The form sections shown on the Forms page. Add a line here to add a new section.
export const FORMS: { slug: string; title: string; desc: string }[] = [
  { slug: 'form-e', title: 'LHDN Form E', desc: 'Annual employer return' },
  { slug: 'cp8d', title: 'C.P.8D', desc: 'Annual employee remuneration listing' },
  { slug: 'ea-form', title: 'EA Form', desc: 'Per-employee annual statement' },
  { slug: 'epf-borang-a', title: 'EPF Borang A', desc: 'Monthly EPF contribution' },
  { slug: 'socso-8a', title: 'SOCSO Borang 8A', desc: 'Monthly SOCSO' },
  { slug: 'eis-lampiran-1', title: 'EIS Lampiran 1', desc: 'Monthly EIS' },
  { slug: 'hrdf-levy', title: 'HRDF Levy', desc: 'Monthly levy' },
  { slug: 'lhdn-audit', title: 'LHDN Audit Files (.txt)', desc: 'MASTER / PAYROLL / CHART files' },
];
export const bySlug = (s: string) => FORMS.find(f => f.slug === s);
