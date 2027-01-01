import type { ReactNode } from 'react';
export function FormModal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <div className="fp-modal-backdrop" role="presentation"><section className="fp-modal" role="dialog" aria-modal="true" aria-label={title}>
    <header className="fp-modal-header"><div><h2>{title}</h2></div><button type="button" className="fp-icon-button" aria-label="Fermer" onClick={onClose}>✕</button></header>
    <div className="fp-modal-content" style={{ overflowY: 'auto', maxHeight: '70vh' }}>{children}</div>
  </section></div>;
}
