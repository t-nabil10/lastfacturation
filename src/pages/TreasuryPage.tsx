import { FormModal } from '../components/ui/FormModal';
import { useEffect, useState } from 'react';
import { Button, Card, PageHeader } from '../components/ui/primitives';
import { Input, Select, stack } from '../components/ui/fields';
import { useToast } from '../app/providers/ToastProvider';
import { useCollection } from '../services/collection';
import { getSupabaseClient } from '../services/supabase/supabaseClient';

type Move = { id: string; date: string; cents: number; dir: 'in' | 'out'; account: string; method: string; label: string; manual?: boolean; transfer?: boolean };
type Inv = { id: string; kind: string; number: string; payments?: { date: string; amount: number; method: string; reference: string }[] };
const dh = (c: number) => (c / 100).toFixed(2).replace('.', ',') + ' DH';
const today = () => new Date().toLocaleDateString('en-CA');
const byMethod = (m: string) => (m === 'Espèces' ? 'Caisse' : 'Banque');

export function TreasuryPage() {
  const accounts = useCollection('treasury_accounts'), manual = useCollection('treasury_transactions'), transfers = useCollection('account_transfers');
  const expenses = useCollection('expenses').items as unknown as { id: string; number: string; date: string; ttc: number; status: string; method: string; description: string }[];
  const { notify } = useToast();
  const [docs, setDocs] = useState<Inv[]>([]);
  useEffect(() => {
    if (!accounts.real) { try { setDocs(JSON.parse(localStorage.getItem('fp_v2_demo_documents') || '[]')); } catch { setDocs([]); } return; }
    void getSupabaseClient()!.from('documents').select('data').then(({ data, error }) => { if (error) notify(error.message, 'warning'); else setDocs(data.map((r) => r.data as Inv)); });
  }, [accounts.real]);
  const [m, setM] = useState({ date: today(), amount: '', dir: 'in', account: 'Caisse', to: 'Banque', description: '', reference: '' });
  const [name, setName] = useState(''); const [opening, setOpening] = useState('');
  const [f, setF] = useState({ account: '', dir: '', from: '', to: '' });
  const names = [...new Set(['Caisse', 'Banque', ...accounts.items.map((a) => a.name)])];

  // Les paiements de factures et les dépenses payées sont lus à la source : jamais saisis ni comptés deux fois.
  const moves: Move[] = [
    ...docs.filter((d) => d.kind === 'commerciale').flatMap((d) => (d.payments ?? []).map((p, i): Move => ({ id: d.id + i, date: p.date, cents: Math.round(p.amount * 100), dir: 'in', account: byMethod(p.method), method: p.method, label: `Paiement ${d.number} ${p.reference}` }))),
    ...expenses.filter((e) => e.status === 'Payée').map((e): Move => ({ id: e.id, date: e.date, cents: Math.round(e.ttc * 100), dir: 'out', account: byMethod(e.method), method: e.method, label: `${e.number} ${e.description}` })),
    ...manual.items.map((t): Move => ({ id: t.id, date: t.date, cents: Math.round(Number(t.amount) * 100), dir: t.dir as 'in' | 'out', account: t.account, method: 'Manuel', label: `${t.description} ${t.reference}`, manual: true })),
    ...transfers.items.flatMap((t) => (['out', 'in'] as const).map((dir): Move => ({ id: t.id, date: t.date, cents: Math.round(Number(t.amount) * 100), dir, account: dir === 'out' ? t.account : t.to, method: 'Virement interne', label: `Transfert ${t.account} → ${t.to} ${t.description}`, transfer: true }))),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const balance = (a: string) => moves.filter((x) => x.account === a).reduce((s, x) => s + (x.dir === 'in' ? x.cents : -x.cents), Math.round(Number(accounts.items.find((c) => c.name === a)?.opening || 0) * 100));
  const shown = moves.filter((x) => (!f.account || x.account === f.account) && (!f.dir || x.dir === f.dir) && (!f.from || x.date >= f.from) && (!f.to || x.date <= f.to));
  const flow = (list: Move[], dir: string) => list.filter((x) => x.dir === dir && !x.transfer).reduce((s, x) => s + x.cents, 0);

  const [modal, setModal] = useState(false);
  const add = async (transfer: boolean) => {
    const amount = Math.round(Number(m.amount) * 100) / 100;
    if (!m.date || !(amount > 0) || (!transfer && !m.description.trim()) || (transfer && m.account === m.to)) return notify('Vérifiez la date, le montant, la description et les comptes.', 'warning');
    if (await (transfer ? transfers : manual).save({ ...m, id: crypto.randomUUID(), amount: String(amount) })) { setM({ ...m, amount: '', description: '', reference: '' }); setModal(false); }
  };
  const saveAccount = async () => {
    if (!name.trim()) return notify('Nom du compte obligatoire.', 'warning');
    const old = accounts.items.find((a) => a.name === name.trim());
    if (await accounts.save({ id: old?.id ?? crypto.randomUUID(), name: name.trim(), opening: String(Number(opening) || 0) })) { setName(''); setOpening(''); }
  };
  const acc = names.map((n) => [n]);
  return <div style={stack}>
    <PageHeader title="Trésorerie" subtitle="Soldes et mouvements (flux de trésorerie, pas un bénéfice comptable)." actions={<Button onClick={() => {  setModal(true); }}>Nouveau mouvement</Button>}/>
    <Card>{names.map((n) => <p key={n}>{n} : <strong>{dh(balance(n))}</strong></p>)}
      <div className="fp-form-grid"><Input label="Compte" value={name} set={setName}/><Input label="Solde initial" type="number" value={opening} set={setOpening}/></div>
      <Button variant="secondary" onClick={() => void saveAccount()}>Ajouter ou mettre à jour le compte</Button></Card>
    {modal && <FormModal title="Mouvement" onClose={() => setModal(false)}><div className="fp-form-grid">
        <Input label="Date" type="date" value={m.date} set={(date) => setM({ ...m, date })}/><Input label="Montant" type="number" value={m.amount} set={(amount) => setM({ ...m, amount })}/>
        <Select label="Sens" value={m.dir} set={(dir) => setM({ ...m, dir })} options={[['in','Entrée'],['out','Sortie']]}/>
        <Select label="Compte du mouvement" value={m.account} set={(account) => setM({ ...m, account })} options={acc}/>
        <Select label="Vers (transfert)" value={m.to} set={(to) => setM({ ...m, to })} options={acc}/>
        <Input label="Description" value={m.description} set={(description) => setM({ ...m, description })}/><Input label="Référence" value={m.reference} set={(reference) => setM({ ...m, reference })}/>
      </div><div className="fp-form-actions"><Button onClick={() => void add(false)}>Ajouter le mouvement</Button><Button variant="secondary" onClick={() => void add(true)}>Transférer</Button></div></FormModal>}
    <Card><div className="fp-form-grid">
        <Select label="Filtrer par compte" value={f.account} set={(account) => setF({ ...f, account })} options={[['','Tous'], ...acc]}/>
        <Select label="Filtrer par sens" value={f.dir} set={(dir) => setF({ ...f, dir })} options={[['','Tous'],['in','Entrées'],['out','Sorties']]}/>
        <Input label="Du" type="date" value={f.from} set={(from) => setF({ ...f, from })}/><Input label="Au" type="date" value={f.to} set={(to) => setF({ ...f, to })}/>
      </div>
      <p><strong>Encaissements : {dh(flow(shown, 'in'))} · Décaissements : {dh(flow(shown, 'out'))}</strong></p>
      {[...new Set(shown.map((x) => x.date.slice(0, 7)))].map((mo) => { const l = shown.filter((x) => x.date.startsWith(mo)); return <p key={mo}>{mo} : +{dh(flow(l, 'in'))} / −{dh(flow(l, 'out'))}</p>; })}
<div className="fp-table-wrap"><table className="fp-data-table"><thead><tr><th>Date</th><th>Compte</th><th>Mode</th><th>Libellé</th><th>Montant</th><th>Actions</th></tr></thead><tbody>
      {shown.map((x) => <tr key={x.id + x.dir}><td>{x.date}</td><td>{x.account}</td><td>{x.method}</td><td>{x.label}</td><td><strong>{x.dir === 'in' ? '+' : '−'}{dh(x.cents)}</strong></td><td>
        {(x.manual || (x.transfer && x.dir === 'out')) && <Button variant="secondary" onClick={() => void (x.manual ? manual : transfers).remove(x.id)}>Supprimer</Button>}</td></tr>)}
</tbody></table></div>
    </Card>
  </div>;
}
