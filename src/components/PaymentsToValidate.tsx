import { Button } from './ui/primitives';
import { usePayments } from './usePayments';
import type { Doc } from '../pages/DocumentsPage';

export function PaymentsToValidate({ docs, onDone }: { docs: Doc[]; onDone: () => void }) {
  const { db, notify, list, reload } = usePayments();
  const pending = list.filter((p) => p.status === 'en attente');
  const decide = async (id: string, ok: boolean) => {
    const { error } = await db.rpc('decide_seller_payment', { p_id: id, p_ok: ok });
    if (error) return notify(error.message, 'warning');
    notify(ok ? 'Encaissement validé.' : 'Encaissement refusé.'); await reload(); onDone();
  };
  return <div><h2>Encaissements à valider ({pending.length})</h2>
    {!pending.length ? <p>Aucun encaissement en attente.</p> : <div className="fp-table-wrap"><table className="fp-data-table"><thead><tr><th>Date</th><th>Facture</th><th>Client</th><th>Montant</th><th>Mode</th><th>Actions</th></tr></thead><tbody>
      {pending.map((p) => { const d = docs.find((x) => x.id === p.document_id); return <tr key={p.id}><td>{p.paid_on}</td><td>{d?.number}</td><td>{(d?.client as { nom?: string })?.nom}</td><td>{Number(p.amount).toFixed(2)} DH</td><td>{p.method} {p.reference}</td>
        <td><Button onClick={() => void decide(p.id, true)}>Valider</Button><Button variant="secondary" onClick={() => void decide(p.id, false)}>Refuser</Button></td></tr>; })}
    </tbody></table></div>}
  </div>;
}
