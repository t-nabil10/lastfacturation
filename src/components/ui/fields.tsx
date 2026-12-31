export const Input = ({ label, value, set, type = 'text' }: { label: string; value: string; set: (v: string) => void; type?: string }) =>
  <label className="fp-field"><span className="fp-label">{label}</span><input className="fp-input" aria-label={label} type={type} value={value} onChange={(e) => set(e.target.value)}/></label>;
export const Select = ({ label, value, set, options }: { label: string; value: string; set: (v: string) => void; options: string[][] }) =>
  <label className="fp-field"><span className="fp-label">{label}</span><select className="fp-select" aria-label={label} value={value} onChange={(e) => set(e.target.value)}>{options.map(([v, t]) => <option key={v} value={v}>{t ?? v}</option>)}</select></label>;
export const stack = { display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' } as const;
export const line = { display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBlock: 8 } as const;
