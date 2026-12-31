import { useState } from 'react';
import { Button, Card, PageHeader, Badge } from '../components/ui/primitives';
import { useSettings } from '../app/providers/SettingsProvider';
import { useToast } from '../app/providers/ToastProvider';
import '../styles/invoice.css';

// Montants en centimes (entiers) : aucun cumul en virgule flottante.
type Line = { designation: string; unit: string; qty: string; price: string; discount: string; vat: number };
type Payment = { date: string; amount: number; method: string; reference: string };
type Client = { id: string; name: string; company_name: string; address: string; city: string; ice: string };
type Article = { id: string; designation: string; unit: string; selling_price_ht: number | ''; vat_rate: number; is_active: boolean };
type Invoice = { id: string; number: string; date: string; due: string; client: Client; lines: Line[]; notes: string; payments: Payment[] };

const KEY = 'fp_v2_invoices';
const SEQ = 'fp_v2_invoice_seq';
const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) || '') as T; } catch { return d; } };
const num = (s: string) => Number(s.replace(',', '.')) || 0;
const dh = (c: number) => new Intl.NumberFormat('fr-MA', { minimumFractionDigits: 2 }).format(c / 100) + ' DH';
const frDate = (d: string) => d.split('-').reverse().join('/');
const today = () => new Date().toLocaleDateString('en-CA');
const lineHt = (l: Line) => {
  const gross = Math.round((Math.round(num(l.qty) * 1000) * Math.round(num(l.price) * 100)) / 1000);
  return gross - Math.round((gross * Math.round(num(l.discount) * 100)) / 10000);
};
const totals = (lines: Line[]) => {
  const base = new Map<number, number>();
  lines.forEach((l) => base.set(l.vat, (base.get(l.vat) || 0) + lineHt(l)));
  const vats = [...base].sort((a, b) => a[0] - b[0]).map(([rate, ht]) => ({ rate, ht, tva: Math.round((ht * rate) / 100) }));
  const ht = vats.reduce((s, v) => s + v.ht, 0);
  const tva = vats.reduce((s, v) => s + v.tva, 0);
  return { vats, ht, tva, ttc: ht + tva };
};
const paid = (i: Invoice) => i.payments.reduce((s, p) => s + p.amount, 0);
const status = (i: Invoice) => {
  const rest = totals(i.lines).ttc - paid(i);
  if (rest <= 0) return 'Payée';
  if (i.due < today()) return 'En retard';
  return paid(i) ? 'Partiellement payée' : 'Non payée';
};
const emptyLine = (): Line => ({ designation: '', unit: 'unité', qty: '1', price: '', discount: '0', vat: 20 });
const TEMPLATES = [['classic', 'Classique'], ['modern', 'Moderne'], ['elegant', 'Élégant']];

export function InvoicesPage() {
  const { settings } = useSettings();
  const { notify } = useToast();
  const [items, setItems] = useState<Invoice[]>(() => read(KEY, []));
  const [draft, setDraft] = useState<Invoice | null>(null);
  const [viewId, setViewId] = useState<string | null>(null);
  const [tpl, setTpl] = useState(() => read('fp_v2_template', 'classic'));
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [pay, setPay] = useState({ date: today(), amount: '', method: 'Virement', reference: '' });
  const clients = read<Client[]>('fp_v2_clients', []);
  const articles = read<Article[]>('fp_v2_articles', []).filter((a) => a.is_active);
  const view = items.find((i) => i.id === viewId);

  const store = (next: Invoice[]) => { localStorage.setItem(KEY, JSON.stringify(next)); setItems(next); };
  const setLine = (n: number, patch: Partial<Line>) => setDraft((d) => d && { ...d, lines: d.lines.map((l, i) => (i === n ? { ...l, ...patch } : l)) });

  const save = () => {
    if (!draft) return;
    if (!draft.client.name.trim()) return notify('Choisissez un client.', 'warning');
    if (!draft.date || !draft.due || draft.due < draft.date) return notify('Vérifiez la date et l’échéance.', 'warning');
    if (draft.lines.some((l) => !l.designation.trim() || num(l.qty) <= 0 || num(l.price) < 0 || l.price === '' || num(l.discount) < 0 || num(l.discount) > 100)) return notify('Vérifiez les lignes (désignation, quantité, prix, remise).', 'warning');
    const fresh = read<Invoice[]>(KEY, []);
    let inv = draft;
    if (!inv.id) {
      const year = inv.date.slice(0, 4);
      const seq = read<Record<string, number>>(SEQ, {});
      seq[year] = (seq[year] || 0) + 1;
      localStorage.setItem(SEQ, JSON.stringify(seq));
      inv = { ...inv, id: crypto.randomUUID(), number: `FAC-${year}-${String(seq[year]).padStart(4, '0')}` };
      store([inv, ...fresh]);
    } else store(fresh.map((i) => (i.id === inv.id ? inv : i)));
    setDraft(null); setViewId(inv.id); notify('Facture enregistrée.');
  };

  const addPayment = (inv: Invoice) => {
    const amount = Math.round(num(pay.amount) * 100);
    if (amount <= 0 || !pay.date) return notify('Saisissez un montant et une date.', 'warning');
    if (amount > totals(inv.lines).ttc - paid(inv)) return notify('Le montant dépasse le reste à payer.', 'warning');
    store(items.map((i) => (i.id === inv.id ? { ...i, payments: [...i.payments, { ...pay, amount }] } : i)));
    setPay({ ...pay, amount: '', reference: '' }); notify('Paiement enregistré.');
  };

  const field = (label: string, value: string, on: (v: string) => void, type = 'text') => (
    <label className="fp-field"><span className="fp-label">{label}</span><input className="fp-input" type={type} value={value} onChange={(e) => on(e.target.value)} /></label>
  );

  if (draft) {
    const t = totals(draft.lines);
    return <Card><div className="inv-form">
      <h2>{draft.number || 'Nouvelle facture'}</h2>
      <div className="inv-grid">
        <label className="fp-field"><span className="fp-label">Client</span>
          <select className="fp-select" value={draft.client.id} onChange={(e) => { const c = clients.find((x) => x.id === e.target.value); if (c) setDraft({ ...draft, client: { id: c.id, name: c.name, company_name: c.company_name, address: c.address, city: c.city, ice: c.ice } }); }}>
            <option value={draft.client.id}>{draft.client.name || 'Sélectionner…'}</option>
            {clients.filter((c) => c.id !== draft.client.id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select></label>
        {field('Adresse sur la facture', draft.client.address, (v) => setDraft({ ...draft, client: { ...draft.client, address: v } }))}
        {draft.id ? null : field('Date', draft.date, (v) => setDraft({ ...draft, date: v }), 'date')}
        {field('Échéance', draft.due, (v) => setDraft({ ...draft, due: v }), 'date')}
      </div>
      {draft.lines.map((l, n) => <div className="inv-line" key={n}>
        <label className="fp-field"><span className="fp-label">Article</span>
          <select className="fp-select" value="" onChange={(e) => { const a = articles.find((x) => x.id === e.target.value); if (a) setLine(n, { designation: a.designation, unit: a.unit, price: String(a.selling_price_ht), vat: a.vat_rate }); }}>
            <option value="">Saisie libre</option>{articles.map((a) => <option key={a.id} value={a.id}>{a.designation}</option>)}
          </select></label>
        {field('Désignation', l.designation, (v) => setLine(n, { designation: v }))}
        {field('Qté', l.qty, (v) => setLine(n, { qty: v }))}
        {field('P.U. HT', l.price, (v) => setLine(n, { price: v }))}
        {field('Remise %', l.discount, (v) => setLine(n, { discount: v }))}
        <label className="fp-field"><span className="fp-label">TVA</span><select className="fp-select" value={l.vat} onChange={(e) => setLine(n, { vat: Number(e.target.value) })}>{[0, 7, 10, 14, 20].map((r) => <option key={r} value={r}>{r}%</option>)}</select></label>
        <Button variant="secondary" disabled={draft.lines.length === 1} onClick={() => setDraft({ ...draft, lines: draft.lines.filter((_, i) => i !== n) })}>Retirer</Button>
      </div>)}
      <Button variant="secondary" onClick={() => setDraft({ ...draft, lines: [...draft.lines, emptyLine()] })}>Ajouter une ligne</Button>
      {field('Notes', draft.notes, (v) => setDraft({ ...draft, notes: v }))}
      <p>HT {dh(t.ht)}, TVA {dh(t.tva)}, <strong>TTC {dh(t.ttc)}</strong></p>
      <div className="inv-actions"><Button onClick={save}>Enregistrer la facture</Button><Button variant="secondary" onClick={() => setDraft(null)}>Annuler</Button></div>
    </div></Card>;
  }

  if (view) {
    const t = totals(view.lines);
    const c = settings.company;
    return <div className="inv-view">
      <div className="inv-actions no-print">
        <Button variant="secondary" onClick={() => setViewId(null)}>Retour</Button>
        {TEMPLATES.map(([id, label]) => <Button key={id} variant={tpl === id ? 'teal' : 'secondary'} onClick={() => { setTpl(id); localStorage.setItem('fp_v2_template', JSON.stringify(id)); }}>{label}</Button>)}
        {!view.payments.length && <Button variant="secondary" onClick={() => setDraft(view)}>Modifier</Button>}
        <Button onClick={() => { const old = document.title; document.title = view.number; window.print(); document.title = old; }}>Imprimer / PDF</Button>
      </div>
      <article className={`sheet ${tpl}`}>
        <header>
          <div><h1>{c.companyName || 'Votre société (Paramètres)'}</h1><p>{[c.address, c.city].filter(Boolean).join(', ')}</p><p>{[c.phone, c.email].filter(Boolean).join(' | ')}</p></div>
          <div className="doc"><h2>FACTURE</h2><p><b>{view.number}</b></p><p>Date : {frDate(view.date)}</p><p>Échéance : {frDate(view.due)}</p></div>
        </header>
        <section className="to"><small>Facturé à</small><p><b>{view.client.name}</b></p><p>{view.client.company_name}</p><p>{[view.client.address, view.client.city].filter(Boolean).join(', ')}</p>{view.client.ice && <p>ICE : {view.client.ice}</p>}</section>
        <table><thead><tr><th>Désignation</th><th>Qté</th><th>P.U. HT</th><th>Remise</th><th>TVA</th><th>Total HT</th></tr></thead>
          <tbody>{view.lines.map((l, i) => <tr key={i}><td>{l.designation}</td><td>{l.qty} {l.unit}</td><td>{dh(Math.round(num(l.price) * 100))}</td><td>{num(l.discount)}%</td><td>{l.vat}%</td><td>{dh(lineHt(l))}</td></tr>)}</tbody></table>
        <dl>
          <div><dt>Total HT</dt><dd>{dh(t.ht)}</dd></div>
          {t.vats.map((v) => <div key={v.rate}><dt>TVA {v.rate}% sur {dh(v.ht)}</dt><dd>{dh(v.tva)}</dd></div>)}
          <div className="ttc"><dt>Total TTC</dt><dd>{dh(t.ttc)}</dd></div>
          {paid(view) > 0 && <><div><dt>Payé</dt><dd>{dh(paid(view))}</dd></div><div><dt>Reste à payer</dt><dd>{dh(t.ttc - paid(view))}</dd></div></>}
        </dl>
        {view.payments.map((p, i) => <p key={i}>Paiement du {frDate(p.date)} : {dh(p.amount)}, {p.method} {p.reference}</p>)}
        {view.notes && <p>{view.notes}</p>}
        <div className="sign">Signature et cachet</div>
        <footer>{[c.companyName, c.ice && `ICE ${c.ice}`, c.identifiantFiscal && `IF ${c.identifiantFiscal}`, c.rc && `RC ${c.rc}`, c.patente && `Patente ${c.patente}`].filter(Boolean).join(' | ')}</footer>
      </article>
      {t.ttc > paid(view) && <Card><div className="inv-grid no-print">
        {field('Date du paiement', pay.date, (v) => setPay({ ...pay, date: v }), 'date')}
        {field('Montant (DH)', pay.amount, (v) => setPay({ ...pay, amount: v }))}
        <label className="fp-field"><span className="fp-label">Mode</span><select className="fp-select" value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })}>{['Virement', 'Chèque', 'Espèces', 'Effet'].map((m) => <option key={m}>{m}</option>)}</select></label>
        {field('Référence', pay.reference, (v) => setPay({ ...pay, reference: v }))}
        <Button onClick={() => addPayment(view)}>Enregistrer le paiement</Button>
      </div></Card>}
    </div>;
  }

  const list = items.filter((i) => `${i.number} ${i.client.name}`.toLowerCase().includes(query.toLowerCase()) && (!filter || status(i) === filter));
  return <div className="inv-view">
    <PageHeader title="Factures" subtitle="Mode démonstration : données enregistrées dans ce navigateur." actions={<Button onClick={() => setDraft({ id: '', number: '', date: today(), due: today(), client: { id: '', name: '', company_name: '', address: '', city: '', ice: '' }, lines: [emptyLine()], notes: '', payments: [] })}>Nouvelle facture</Button>} />
    <Card>
      <div className="inv-grid">{field('Rechercher (numéro, client)', query, setQuery)}
        <label className="fp-field"><span className="fp-label">Statut</span><select className="fp-select" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="">Tous</option>{['Non payée', 'Partiellement payée', 'Payée', 'En retard'].map((s) => <option key={s}>{s}</option>)}</select></label></div>
      {!list.length ? <p>{items.length ? 'Aucun résultat.' : 'Aucune facture. Créez la première avec « Nouvelle facture ».'}</p> :
        <div className="fp-table-wrap"><table className="fp-data-table"><thead><tr><th>Numéro</th><th>Client</th><th>Date</th><th>TTC</th><th>Reste</th><th>Statut</th></tr></thead>
          <tbody>{list.map((i) => <tr key={i.id}><td><Button variant="secondary" onClick={() => setViewId(i.id)}>{i.number}</Button></td><td>{i.client.name}</td><td>{frDate(i.date)}</td><td>{dh(totals(i.lines).ttc)}</td><td>{dh(totals(i.lines).ttc - paid(i))}</td><td><Badge tone={status(i) === 'Payée' ? 'success' : 'warning'}>{status(i)}</Badge></td></tr>)}</tbody></table></div>}
    </Card>
  </div>;
}
