import { FormModal } from '../components/ui/FormModal';
import { useCollection } from '../services/collection';
import { useEffect, useState } from 'react';
import { Button, Card, PageHeader } from '../components/ui/primitives';
import { useAuth } from '../app/providers/AuthProvider';
import { useToast } from '../app/providers/ToastProvider';
import { getSupabaseClient } from '../services/supabase/supabaseClient';
import { ICE_ERROR, isValidIce } from '../services/ice';

const CATS = ['Achats marchandises','Fournitures','Transport','Carburant','Téléphone et Internet','Électricité et eau','Loyer','Publicité','Entretien et réparation','Frais bancaires','Impôts et taxes','Autres charges'];
const METHODS = ['Espèces','Chèque','Virement','Effet','Carte'];
const blank = () => ({ date: new Date().toLocaleDateString('en-CA'), category: CATS[0], description: '', supplier_id: '', supplier: '', supplier_ice: '', ht: '', rate: '20', method: METHODS[0], status: 'Payée', reference: '', notes: '', due: '', file: '', fileName: '' });
type Form = ReturnType<typeof blank>;
type Expense = Form & { id: string; number: string; vat: number; ttc: number; created_at: string };
const money = (n: number) => n.toFixed(2).replace('.', ',');
const total = (list: number[]) => list.reduce((a, b) => a + Math.round(b * 100), 0) / 100;

export function ExpensesPage() {
  const real = useAuth().session?.mode === 'authorized';
  const { notify } = useToast();
  const suppliers = useCollection('suppliers').items;
  const store = real ? 'fp_v2_expenses' : 'fp_v2_demo_expenses';
  const [items, setItems] = useState<Expense[]>([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [page, setPage] = useState(0);
  const [f, setF] = useState({ q: '', category: '', method: '', from: '', to: '' });

  const load = async () => {
    if (!real) { try { setItems(JSON.parse(localStorage.getItem(store) || '[]')); } catch { setItems([]); } return; }
    const { data, error } = await getSupabaseClient()!.from('expenses').select('data').order('created_at', { ascending: false });
    if (error) notify(`Lecture impossible : ${error.message}`, 'warning'); else setItems(data.map((r) => r.data as Expense));
  };
  useEffect(() => { void load(); }, [real]);
  const [modal, setModal] = useState(false);
  const reset = () => { setModal(false); setForm(blank()); setEditing(null); };

  const save = async () => {
    const ht = Math.round(Number(form.ht) * 100), rate = Number(form.rate);
    if (!form.date || !form.description.trim() || !form.category.trim() || !(ht > 0) || !(rate >= 0 && rate <= 100)) return notify('Date, catégorie, description, montant HT et taux sont obligatoires.', 'warning');
    if (!isValidIce(form.supplier_ice)) return notify(ICE_ERROR, 'warning');
    const vat = Math.round(ht * rate / 100), prefix = `DEP-${form.date.slice(0, 4)}-`;
    const last = Math.max(0, ...items.filter((x) => x.number.startsWith(prefix)).map((x) => Number(x.number.slice(prefix.length))));
    const item: Expense = { ...form, id: editing?.id ?? crypto.randomUUID(), number: editing?.number ?? prefix + String(last + 1).padStart(4, '0'), created_at: editing?.created_at ?? new Date().toISOString(), vat: vat / 100, ttc: (ht + vat) / 100 };
    const next = editing ? items.map((x) => x.id === item.id ? item : x) : [item, ...items];
    if (real) {
      const { error } = await getSupabaseClient()!.from('expenses').upsert({ id: item.id, number: item.number, data: item });
      if (error) return notify(`Enregistrement impossible : ${error.message}`, 'warning');
    } else { try { localStorage.setItem(store, JSON.stringify(next)); } catch { return notify('Espace insuffisant : retirez la pièce jointe.', 'warning'); } }
    setItems(next); reset(); notify(`${item.number} enregistrée.`);
  };
  const remove = async (x: Expense) => {
    if (!window.confirm(`Supprimer ${x.number} ?`)) return;
    if (real) { const { error } = await getSupabaseClient()!.from('expenses').delete().eq('id', x.id); if (error) return notify(error.message, 'warning'); }
    const next = items.filter((i) => i.id !== x.id); if (!real) localStorage.setItem(store, JSON.stringify(next)); setItems(next);
  };
  const shown = items.filter((x) => `${x.number} ${x.description} ${x.supplier} ${x.reference}`.toLowerCase().includes(f.q.toLowerCase())
    && (!f.category || x.category === f.category) && (!f.method || x.method === f.method) && (!f.from || x.date >= f.from) && (!f.to || x.date <= f.to));
  const exportCsv = () => {
    const cell = (v: string) => `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
    const rows = [['Numéro','Date','Catégorie','Description','Fournisseur','ICE','HT (DH)','Taux TVA','TVA (DH)','TTC (DH)','Mode','Statut','Référence'],
      ...shown.map((x) => [x.number, x.date, x.category, x.description, x.supplier, x.supplier_ice, money(Number(x.ht)), x.rate, money(x.vat), money(x.ttc), x.method, x.status, x.reference])];
    const url = URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = 'depenses.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const input = (label: string, value: string, set: (v: string) => void, type = 'text', list?: string) =>
    <label className="fp-field" key={label}><span className="fp-label">{label}</span><input className="fp-input" aria-label={label} type={type} list={list} value={value} onChange={(e) => set(e.target.value)}/></label>;
  const select = (label: string, value: string, set: (v: string) => void, options: string[], empty?: string) =>
    <label className="fp-field"><span className="fp-label">{label}</span><select className="fp-select" aria-label={label} value={value} onChange={(e) => set(e.target.value)}>{empty && <option value="">{empty}</option>}{options.map((o) => <option key={o}>{o}</option>)}</select></label>;
  const field = (k: keyof Form, label: string, type?: string, list?: string) => input(label, form[k], (v) => setForm({ ...form, [k]: v }), type, list);
  const cats = [...new Set([...CATS, ...items.map((x) => x.category)])];

  return <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
    <PageHeader title="Dépenses" subtitle={real ? 'Dépenses enregistrées dans Supabase.' : 'Mode démonstration : données enregistrées dans ce navigateur.'}  actions={<Button onClick={() => { reset(); setModal(true); }}>Nouvelle dépense</Button>}/>
    {modal && <FormModal title="Dépense" onClose={reset}>
      <datalist id="cats">{cats.map((c) => <option key={c} value={c}/>)}</datalist>
      <div className="fp-form-grid">
        {field('date', 'Date', 'date')}{field('category', 'Catégorie', 'text', 'cats')}{field('description', 'Description')}<label className="fp-field"><span className="fp-label">Fournisseur enregistré</span><select className="fp-select" aria-label="Fournisseur enregistré" value={form.supplier_id ?? ''} onChange={(e) => { const s = suppliers.find((x) => x.id === e.target.value); setForm({ ...form, supplier_id: s?.id ?? '', supplier: s?.name ?? '', supplier_ice: s?.ice ?? '' }); }}><option value="">Saisie libre</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>{field('supplier', 'Fournisseur')}{field('supplier_ice', 'ICE fournisseur')}
        {field('ht', 'Montant HT', 'number')}{field('rate', 'Taux TVA (%)', 'number')}
        {select('Mode de paiement', form.method, (v) => setForm({ ...form, method: v }), METHODS)}
        {select('Statut', form.status, (v) => setForm({ ...form, status: v }), ['Payée','À payer'])}
        {field('due', 'Échéance de paiement', 'date')}<label className="fp-field"><span className="fp-label">Pièce jointe (image ou PDF, 1 Mo max)</span><input type="file" aria-label="Pièce jointe" accept="image/png,image/jpeg,application/pdf" onChange={(e) => { const file = e.target.files?.[0]; if (!file) return; if (file.size > 1048576) return notify('Fichier supérieur à 1 Mo.', 'warning'); const r = new FileReader(); r.onload = () => setForm((p) => ({ ...p, file: String(r.result), fileName: file.name })); r.readAsDataURL(file); }}/>{form.fileName && <button type="button" onClick={() => setForm({ ...form, file: '', fileName: '' })}>Retirer {form.fileName}</button>}</label>{field('reference', 'Référence')}{field('notes', 'Notes')}
      </div>
      <div className="fp-form-actions"><Button onClick={() => void save()}>{editing ? `Enregistrer ${editing.number}` : 'Ajouter la dépense'}</Button>{editing && <Button variant="secondary" onClick={reset}>Annuler</Button>}</div>
    </FormModal>}
    <Card>
      <div className="fp-form-grid">
        {input('Recherche', f.q, (q) => setF({ ...f, q }))}{select('Filtrer par catégorie', f.category, (category) => setF({ ...f, category }), cats, 'Toutes')}
        {select('Filtrer par mode', f.method, (method) => setF({ ...f, method }), METHODS, 'Tous')}{input('Du', f.from, (from) => setF({ ...f, from }), 'date')}{input('Au', f.to, (to) => setF({ ...f, to }), 'date')}
      </div>
      <p><strong>HT : {money(total(shown.map((x) => Number(x.ht))))} DH · TVA : {money(total(shown.map((x) => x.vat)))} DH · TTC : {money(total(shown.map((x) => x.ttc)))} DH</strong></p>
      <Button variant="secondary" onClick={exportCsv} disabled={!shown.length}>Exporter CSV</Button>
<div className="fp-table-wrap"><table className="fp-data-table"><thead><tr><th>Numéro</th><th>Date</th><th>Catégorie</th><th>Description</th><th>TTC</th><th>Statut</th><th>Actions</th></tr></thead><tbody>
      {shown.slice(Math.min(page, Math.max(0, Math.ceil(shown.length / 20) - 1)) * 20).slice(0, 20).map((x) => <tr key={x.id}><td><span className="fp-primary-cell">{x.number}</span></td><td>{x.date}</td><td>{x.category}</td><td>{x.description}</td><td>{money(x.ttc)} DH</td><td>{x.status}</td><td>
        {x.file && <a href={x.file} download={x.fileName}>Pièce jointe</a>}
        <Button variant="secondary" onClick={() => { const { id: _i, number: _n, vat: _v, ttc: _t, created_at: _c, ...rest } = x; setForm({ ...blank(), ...rest }); setEditing(x); setModal(true); }}>Modifier</Button>
        <Button variant="secondary" onClick={() => void remove(x)}>Supprimer</Button>
      </td></tr>)}
</tbody></table></div>
      {shown.length > 20 && <p><Button variant="secondary" disabled={!page} onClick={() => setPage(page - 1)}>Précédent</Button> {page + 1}/{Math.ceil(shown.length / 20)} <Button variant="secondary" disabled={(page + 1) * 20 >= shown.length} onClick={() => setPage(page + 1)}>Suivant</Button></p>}
      {!shown.length && <p>Aucune dépense.</p>}
    </Card>
  </div>;
}
