import { useState } from 'react';
import { Button } from './ui/primitives';
import { FormModal } from './ui/FormModal';
import { usePayments } from './usePayments';
import type { Doc } from '../pages/DocumentsPage';

const COLORS = ['#0d9488', '#2563eb', '#7c3aed', '#db2777', '#ea580c', '#0891b2', '#4f46e5', '#65a30d'];
const dh = (c: number) => `${(c / 100).toLocaleString('fr-MA', { minimumFractionDigits: 2 })} DH`;
const cents = (n: number | string) => Math.round(Number(n) * 100);

/** Factures reçues par le vendeur, par client. Un encaissement saisi attend la validation de l'admin. */
export function Encaissements({ docs }: { docs: Doc[] }) {
  const { db, notify, list: payments, reload } = usePayments();
  const [doc, setDoc] = useState<Doc | null>(null);
  const [form, setForm] = useState({ amount: '', date: new Date().toLocaleDateString('en-CA'), method: 'Espèces', reference: '' });
  const [busy, setBusy] = useState(false);
  const waiting = (d: Doc) => payments.filter((p) => p.document_id === d.id && p.status === 'en attente').reduce((s, p) => s + cents(p.amount), 0);
  const groups = new Map<string, Doc[]>();
  docs.filter((d) => d.kind === 'commerciale').forEach((d) => {
    const name = String((d.client as { nom?: string })?.nom ?? 'Client');
    groups.set(name, [...(groups.get(name) ?? []), d]);
  });
  const paid = (d: Doc) => (d.payments ?? []).reduce((s, p) => s + cents(p.amount), 0);
  const rest = (d: Doc) => Math.max(0, cents(d.totalTTC) - paid(d));
  const save = async () => {
    if (!doc || busy) return;
    const amount = cents(form.amount.replace(',', '.'));
    if (!(amount > 0) || !form.date) return notify('Saisissez un montant et une date.', 'warning');
    if (amount > rest(doc) - waiting(doc)) return notify('Le montant dépasse le reste à encaisser.', 'warning');
    setBusy(true);
    const { error } = await db.from('seller_payments').insert({ document_id: doc.id, amount: amount / 100, paid_on: form.date, method: form.method, reference: form.reference });
    setBusy(false);
    if (error) return notify(error.message, 'warning');
    setDoc(null); notify('Encaissement envoyé à l’administrateur.'); void reload();
  };
  return <div><h2>Encaissements par client</h2>
    {!groups.size && <p>Aucune facture reçue.</p>}
    {[...groups].sort(([a], [b]) => a.localeCompare(b, 'fr')).map(([name, list], n) => <section className="enc-client" key={name} style={{ borderColor: COLORS[n % COLORS.length] }}>
      <div className="enc-head" style={{ color: COLORS[n % COLORS.length] }}><span>{name}</span><span>Reste à payer : {dh(list.reduce((s, d) => s + rest(d), 0))}</span></div>
      <table><thead><tr><th>Facture</th><th>TTC</th><th>Encaissé</th><th>Reste</th><th>État</th><th>Action</th></tr></thead><tbody>
        {list.map((d) => { const [label, bg, fg] = !rest(d) ? ['Total', '#dcfce7', '#166534'] : paid(d) ? ['Partiel', '#ffedd5', '#9a3412'] : ['Non payée', '#fee2e2', '#991b1b'];
          return <tr key={d.id}><td>{d.number}</td><td>{dh(cents(d.totalTTC))}</td><td>{dh(paid(d))}</td><td style={{ color: fg, fontWeight: 700 }}>{dh(rest(d))}</td><td><span className="enc-tag" style={{ background: bg, color: fg }}>{label}</span>{waiting(d) > 0 && <div><small>{dh(waiting(d))} en attente</small></div>}</td><td>{rest(d) > waiting(d) && <Button variant="secondary" onClick={() => { setDoc(d); setForm({ ...form, amount: '', reference: '' }); }}>Encaisser</Button>}</td></tr>; })}
      </tbody></table>
    </section>)}
    {doc && <FormModal title={`Encaissement ${doc.number}`} onClose={() => setDoc(null)}><div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <p>Reste à encaisser : {dh(rest(doc) - waiting(doc))}</p>
      <input className="fp-input" aria-label="Montant" inputMode="decimal" placeholder="Montant (DH)" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
      <input className="fp-input" aria-label="Date" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
      <select className="fp-select" aria-label="Mode" value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>{['Espèces', 'Chèque', 'Virement', 'Effet'].map((m) => <option key={m}>{m}</option>)}</select>
      <input className="fp-input" aria-label="Référence" placeholder="Référence (n° chèque…)" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
      <Button disabled={busy} onClick={() => void save()}>Envoyer pour validation</Button>
    </div></FormModal>}
  </div>;
}
