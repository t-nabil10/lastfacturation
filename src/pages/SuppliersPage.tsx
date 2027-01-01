import { useState } from 'react';
import { Button, Card, PageHeader } from '../components/ui/primitives';
import { Input, line, stack } from '../components/ui/fields';
import { useToast } from '../app/providers/ToastProvider';
import { useCollection, type Row } from '../services/collection';
import { ICE_ERROR, isValidIce } from '../services/ice';

const FIELDS = [['name','Nom'],['company','Société'],['ice','ICE'],['if_number','IF'],['rc','RC'],['address','Adresse'],['city','Ville'],['phone','Téléphone'],['email','Email'],['notes','Notes']];
export function SuppliersPage() {
  const { items, save, remove } = useCollection('suppliers');
  const expenses = useCollection('expenses').items as unknown as { id: string; number: string; date: string; ttc: number; supplier_id?: string }[];
  const { notify } = useToast();
  const [form, setForm] = useState<Row>({ id: '' });
  const [q, setQ] = useState('');
  const [open, setOpen] = useState('');
  const submit = async () => {
    if (!form.name?.trim()) return notify('Le nom est obligatoire.', 'warning');
    if (!isValidIce(form.ice)) return notify(ICE_ERROR, 'warning');
    if (await save({ ...form, id: form.id || crypto.randomUUID() })) setForm({ id: '' });
  };
  return <div style={stack}>
    <PageHeader title="Fournisseurs" subtitle="Annuaire et historique des dépenses."/>
    <Card><div className="fp-form-grid">{FIELDS.map(([k, t]) => <Input key={k} label={t} value={form[k] ?? ''} set={(v) => setForm({ ...form, [k]: v })}/>)}</div>
      <div className="fp-form-actions"><Button onClick={() => void submit()}>{form.id ? 'Enregistrer' : 'Ajouter le fournisseur'}</Button>{form.id && <Button variant="secondary" onClick={() => setForm({ id: '' })}>Annuler</Button>}</div></Card>
    <Card><Input label="Recherche" value={q} set={setQ}/>
      {items.filter((s) => `${s.name} ${s.company} ${s.ice} ${s.city}`.toLowerCase().includes(q.toLowerCase())).map((s) => {
        const history = expenses.filter((e) => e.supplier_id === s.id);
        return <div key={s.id}><div style={line}><span style={{ marginRight: 'auto' }}><strong>{s.name}</strong> {s.company} {s.ice && `· ICE ${s.ice}`}</span>
          <Button variant="secondary" onClick={() => setOpen(open === s.id ? '' : s.id)}>Historique ({history.length})</Button>
          <Button variant="secondary" onClick={() => { setForm(s); window.scrollTo(0, 0); }}>Modifier</Button>
          {!history.length && <Button variant="secondary" onClick={() => void remove(s.id)}>Supprimer</Button>}</div>
          {open === s.id && history.map((e) => <p key={e.id}>{e.number} · {e.date} · {e.ttc.toFixed(2)} DH</p>)}</div>;
      })}
      {!items.length && <p>Aucun fournisseur.</p>}</Card>
  </div>;
}
