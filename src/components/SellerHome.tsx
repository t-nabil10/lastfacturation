import { useEffect, useState } from 'react';
import { Card } from './ui/primitives';
import { SellerInbox } from './SellerInbox';
import { getSupabaseClient } from '../services/supabase/supabaseClient';
import { add, c, dh, remaining, useDocuments } from '../services/finance';
export function SellerHome() {
  const docs = useDocuments();
  const [clients, setClients] = useState(0);
  const [me, setMe] = useState<Record<string, string>>({});
  useEffect(() => {
    const db = getSupabaseClient()!;
    void db.from('clients').select('id', { count: 'exact', head: true }).then(({ count }) => setClients(count ?? 0));
    void db.from('sellers').select('*').maybeSingle().then(({ data }) => setMe(data ?? {}));
  }, []);
  const inv = docs.filter((d) => d.kind === 'commerciale');
  const n = (k: string) => docs.filter((d) => d.kind === k).length;
  const stats = [['Clients', clients], ['Factures', n('commerciale')], ['Devis', n('devis')], ['Bons de livraison', n('bl')],
    ['Facturé TTC', dh(add(inv.map((d) => c(d.totalTTC)))) + ' DH'], ['Encaissé', dh(add(inv.flatMap((d) => d.payments ?? []).map((p) => c(p.amount)))) + ' DH'], ['Reste à encaisser', dh(add(inv.map((d) => remaining(d, docs)))) + ' DH']];
  return <>
    <Card><div className="fp-form-grid">{stats.map(([t, v]) => <div key={t}><small>{t}</small><h2>{v}</h2></div>)}</div></Card>
    <Card><h2>Activité récente</h2>{[...docs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5).map((d) => <p key={d.number}>{d.date} · {d.number} · {d.client?.nom} · {dh(c(d.totalTTC))} DH</p>)}</Card>
    <SellerInbox/>
    <Card><h2>Mon profil</h2><p>{me.code} · {me.full_name}</p><p>{me.email} · {me.phone}</p><p>{me.address} {me.city}</p></Card>
  </>;
}
