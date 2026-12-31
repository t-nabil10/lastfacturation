import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader, Card } from '../components/ui/primitives';
import { Input, Select, stack } from '../components/ui/fields';
import { Table, add, c, dh, remaining, today, useDocuments } from '../services/finance';

export function ReceivablesPage() {
  const docs = useDocuments();
  const [client, setClient] = useState(''); const [until, setUntil] = useState(''); const [state, setState] = useState('');
  const invoices = docs.filter((d) => d.kind === 'commerciale' && (!client || d.client?.nom === client));
  const status = (d: typeof docs[number]) => d.echeance && d.echeance < today() ? 'En retard' : d.payments?.length ? 'Partiellement payée' : 'Non payée';
  const open = invoices.filter((d) => remaining(d, docs) > 0 && (!until || (d.echeance && d.echeance <= until)) && (!state || status(d) === state));
  const names = [...new Set(docs.filter((d) => d.kind === 'commerciale').map((d) => d.client?.nom ?? ''))];
  return <div style={stack}>
    <PageHeader title="Créances clients" subtitle="Soldes à ce jour. Les paiements se saisissent dans Factures."/>
    <Card><div className="fp-form-grid">
      <Select label="Client" value={client} set={setClient} options={[['','Tous'], ...names.map((n) => [n])]}/>
      <Select label="État" value={state} set={setState} options={[['','Tous'],['Non payée'],['Partiellement payée'],['En retard']]}/>
      <Input label="Échéance jusqu’au" type="date" value={until} set={setUntil}/></div>
      <p><strong>Total à encaisser : {dh(add(open.map((d) => remaining(d, docs))))} DH</strong></p><Link to="/factures">Enregistrer un paiement</Link></Card>
    <Table title="Factures à encaisser" period="À ce jour" head={['Facture','Client','Date','Échéance','État','TTC (DH)','Reste (DH)']}
      rows={open.map((d) => [d.number, d.client?.nom ?? '', d.date, d.echeance || '-', status(d), dh(c(d.totalTTC)), dh(remaining(d, docs))])}/>
    <Table title="Historique des paiements" period="Tout" head={['Date','Facture','Client','Mode','Référence','Montant (DH)']}
      rows={invoices.flatMap((d) => (d.payments ?? []).map((p) => [p.date, d.number, d.client?.nom ?? '', p.method, p.reference, dh(c(p.amount))])).sort((a, b) => b[0].localeCompare(a[0]))}/>
  </div>;
}
