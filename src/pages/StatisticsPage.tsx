import { useState } from 'react';
import { PageHeader, Card } from '../components/ui/primitives';
import { Input, Select, stack } from '../components/ui/fields';
import { useCollection } from '../services/collection';
import { Table, add, c, dh, remaining, today, useDocuments } from '../services/finance';

const iso = (y: number, m: number, d: number) => new Date(y, m, d).toLocaleDateString('en-CA');
function range(p: string): [string, string] {
  const n = new Date(), y = n.getFullYear(), m = n.getMonth(), d = n.getDate(), q = m - (m % 3);
  if (p === 'today') return [today(), today()];
  if (p === 'week') { const s = d - ((n.getDay() + 6) % 7); return [iso(y, m, s), iso(y, m, s + 6)]; }
  if (p === 'month') return [iso(y, m, 1), iso(y, m + 1, 0)];
  if (p === 'prev') return [iso(y, m - 1, 1), iso(y, m, 0)];
  if (p === 'quarter') return [iso(y, q, 1), iso(y, q + 3, 0)];
  return [iso(y, 0, 1), iso(y, 11, 31)];
}
export function StatisticsPage() {
  const docs = useDocuments();
  const expensesAll = useCollection('expenses').items as unknown as { date: string; category: string; ht: string; vat: number; ttc: number; status: string }[];
  const manual = useCollection('treasury_transactions').items;
  const [preset, setPreset] = useState('month'); const [custom, setCustom] = useState<[string, string]>(range('month'));
  const [from, to] = preset === 'custom' ? custom : range(preset);
  const inRange = (d: string) => d >= from && d <= to, period = `${from} au ${to}`;
  const within = docs.filter((d) => inRange(d.date));
  const sales = within.filter((d) => d.kind === 'commerciale' || (d.kind === 'avoir' && d.status !== 'Annulé'));
  const sign = (d: { kind: string }) => (d.kind === 'avoir' ? -1 : 1);
  const expenses = expensesAll.filter((e) => inRange(e.date));
  const collected = add(docs.filter((d) => d.kind === 'commerciale').flatMap((d) => d.payments ?? []).filter((p) => inRange(p.date)).map((p) => c(p.amount)));
  const flows = manual.filter((t) => inRange(t.date));
  const cashIn = collected + add(flows.filter((t) => t.dir === 'in').map((t) => c(Number(t.amount))));
  const cashOut = add(expenses.filter((e) => e.status === 'Payée').map((e) => c(e.ttc))) + add(flows.filter((t) => t.dir === 'out').map((t) => c(Number(t.amount))));
  const balances = docs.filter((d) => d.kind === 'commerciale');
  const group = <T,>(list: T[], key: (x: T) => string) => [...new Set(list.map(key))].map((k) => [k, list.filter((x) => key(x) === k)] as const);
  const count = (kind: string, states?: string[]) => String(within.filter((d) => d.kind === kind && (!states || states.includes(d.status ?? ''))).length);
  const clients = group(sales, (d) => d.client?.nom ?? '').map(([name, l]) => ({ name, n: l.filter((d) => d.kind === 'commerciale').length, total: add(l.map((d) => sign(d) * c(d.totalTTC))),
    due: add(balances.filter((d) => d.client?.nom === name).map((d) => remaining(d, docs))) })).sort((a, b) => b.total - a.total);
  const lines = sales.flatMap((d) => d.lines.map((l) => ({ name: l.designation, qty: sign(d) * l.quantite, ht: sign(d) * Math.round(c(l.totalHT) * (100 - (d.remise ?? 0)) / 100) })));
  const articles = group(lines, (l) => l.name).map(([name, l]) => ({ name, qty: add(l.map((x) => x.qty)), ht: add(l.map((x) => x.ht)) })).sort((a, b) => b.ht - a.ht);
  const byCat = group(expenses, (e) => e.category).map(([name, l]) => [name, add(l.map((e) => c(e.ttc)))] as const).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...byCat.map((x) => x[1]));
  return <div style={stack}>
    <PageHeader title="Statistiques et rapports" subtitle="Le facturé et l’encaissé sont distincts. Un flux de trésorerie n’est pas un bénéfice."/>
    <Card><div className="fp-form-grid">
      <Select label="Période" value={preset} set={setPreset} options={[['today','Aujourd’hui'],['week','Cette semaine'],['month','Ce mois'],['prev','Mois précédent'],['quarter','Ce trimestre'],['year','Cette année'],['custom','Personnalisée']]}/>
      {preset === 'custom' && <><Input label="Du" type="date" value={from} set={(v) => setCustom([v, to])}/><Input label="Au" type="date" value={to} set={(v) => setCustom([from, v])}/></>}
    </div></Card>
    <Table title="Synthèse" period={period} head={['Indicateur','Montant (DH)']} rows={[
      ['Facturé HT (net des avoirs)', dh(add(sales.map((d) => sign(d) * c(d.totalHT))))],
      ['TVA facturée (nette des avoirs)', dh(add(sales.map((d) => sign(d) * add(d.tva.map((t) => c(t.amount))))))],
      ['Facturé TTC (net des avoirs)', dh(add(sales.map((d) => sign(d) * c(d.totalTTC))))],
      ['Encaissé sur factures', dh(collected)], ['Solde clients à ce jour', dh(add(balances.map((d) => remaining(d, docs))))],
      ['Dépenses HT', dh(add(expenses.map((e) => c(Number(e.ht)))))], ['TVA sur dépenses (déductibilité à vérifier)', dh(add(expenses.map((e) => c(e.vat))))], ['Dépenses TTC', dh(add(expenses.map((e) => c(e.ttc))))],
      ['Entrées de trésorerie', dh(cashIn)], ['Sorties de trésorerie', dh(cashOut)], ['Mouvement net de trésorerie', dh(cashIn - cashOut)]]}/>
    <Card><h2>Dépenses par catégorie</h2>{byCat.map(([n, v]) => <div key={n}><small>{n} : {dh(v)} DH</small><div style={{ height: 10, width: `${(v / max) * 100}%`, background: '#3b82f6', borderRadius: 4 }}/></div>)}{!byCat.length && <p>Aucune dépense.</p>}</Card>
    <Table title="Évolution mensuelle des dépenses" period={period} head={['Mois','TTC (DH)']} rows={group(expenses, (e) => e.date.slice(0, 7)).map(([m, l]) => [m, dh(add(l.map((e) => c(e.ttc))))]).sort()}/>
    <Table title="Documents" period={period} head={['Type','Nombre']} rows={[['Factures', count('commerciale')], ['Devis', count('devis')], ['Devis acceptés ou convertis', count('devis', ['Accepté','Converti'])], ['Devis refusés', count('devis', ['Refusé'])], ['Bons de livraison', count('bl')], ['Avoirs', count('avoir')]]}/>
    <Table title="Activité clients" period={period} head={['Client','Factures','CA TTC (DH)','Solde à ce jour (DH)']} rows={clients.map((x) => [x.name, String(x.n), dh(x.total), dh(x.due)])}/>
    <Table title="Ventes par article" period={period} head={['Article','Quantité','Total HT (DH)']} rows={articles.map((x) => [x.name, String(x.qty), dh(x.ht)])}/>
  </div>;
}
