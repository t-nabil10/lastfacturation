import { useEffect, useState } from 'react';
import { useAuth } from '../app/providers/AuthProvider';
import { useToast } from '../app/providers/ToastProvider';
import { Button, Card, PageHeader } from '../components/ui/primitives';
import { FormModal } from '../components/ui/FormModal';
import { loadCompany } from '../components/documents/company';
import { getSupabaseClient } from '../services/supabase/supabaseClient';
import { nextNumber, totals, type Doc } from './DocumentsPage';
import { printDoc } from '../components/documents/printDoc';

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Item = { article_id: string; designation: string; qty: string; offert: boolean };
const KIND: Record<string, string> = { commerciale: 'Facture', devis: 'Devis', bl: 'Bon de livraison' };
const blank = (): Item => ({ article_id: '', designation: '', qty: '1', offert: false });

export function OrdersPage() {
  const { session } = useAuth();
  const { notify } = useToast();
  const db = session?.mode === 'authorized' ? getSupabaseClient() : null;
  const vendor = session?.role === 'vendor';
  const [data, setData] = useState<{ orders: Row[]; clients: Row[]; articles: Row[]; sellers: Row[]; map: Row[]; docs: Doc[] }>({ orders: [], clients: [], articles: [], sellers: [], map: [], docs: [] });
  const [modal, setModal] = useState(false);
  const [kind, setKind] = useState('commerciale');
  const [client, setClient] = useState('');
  const [items, setItems] = useState<Item[]>([blank()]);
  const [note, setNote] = useState('');
  const [seller, setSeller] = useState('');
  const [busy, setBusy] = useState('');

  const reload = async () => {
    if (!db) return;
    const [o, c, a, s, m, d] = await Promise.all([
      db.from('seller_orders').select('*').order('created_at', { ascending: false }),
      db.from('clients').select('*'),
      vendor ? db.rpc('seller_articles') : db.from('articles').select('*'),
      db.from('sellers').select('*'),
      db.from('seller_articles_map').select('*'),
      db.from('documents').select('data'),
    ]);
    if (o.error) return notify(`Lecture impossible : ${o.error.message}`, 'warning');
    setData({ orders: o.data ?? [], clients: c.data ?? [], articles: (a.data ?? []) as Row[], sellers: s.data ?? [], map: m.data ?? [], docs: (d.data ?? []).map((r) => r.data as Doc) });
  };
  useEffect(() => { void reload(); }, [db]);
  if (!db) return <PageHeader title="Demandes vendeurs" subtitle="Disponible en mode réel (Supabase) uniquement." />;

  const setItem = (n: number, p: Partial<Item>) => setItems(items.map((x, i) => (i === n ? { ...x, ...p } : x)));
  const send = async () => {
    const c = data.clients.find((x) => x.id === client);
    if (!c || items.some((i) => !i.article_id || !(Number(i.qty) > 0))) return notify('Choisissez le client, les articles et les quantités.', 'warning');
    const { error } = await db.from('seller_orders').insert({ kind, client_id: c.id, client_name: c.company_name || c.name, lines: items, note });
    if (error) return notify(error.message, 'warning');
    setModal(false); setItems([blank()]); setNote(''); notify('Demande envoyée à l’administrateur.'); void reload();
  };

  const validate = async (o: Row, withStamp: boolean) => {
    const company = loadCompany(), c = data.clients.find((x) => x.id === o.client_id);
    if (!company.nom || !c) return notify('Société (Paramètres) ou client manquant.', 'warning');
    const lines = (o.lines as Item[]).map((i) => {
      const a = data.articles.find((x) => x.id === i.article_id);
      return a && { designation: a.designation + (i.offert ? ' (Offert)' : ''), quantite: i.qty, prixHT: i.offert ? '0' : String(a.selling_price_ht), tva: Number(a.vat_rate) };
    });
    if (lines.some((l) => !l)) return notify('Un article demandé n’existe plus.', 'warning');
    setBusy(o.id);
    const k = o.kind as 'commerciale' | 'devis' | 'bl';
    const number = nextNumber(data.docs, k), today = new Date().toLocaleDateString('en-CA');
    const doc = { id: o.id, kind: k, number, date: today, echeance: today, model: 'moderne', payments: [], status: k === 'devis' ? 'Envoyé' : k === 'bl' ? 'Préparé' : undefined,
      entrepreneur: { ...company, logo: undefined, cachet: undefined, prenom: '', showEmail: true }, exonere: company.exonere, legal: company.exonere ? 'TVA non applicable' : '',
      ...totals(lines as NonNullable<(typeof lines)[number]>[], 0, company.exonere), clientId: c.id, sent: true, withStamp,
      client: { nom: c.company_name || c.name, adresse: [c.address, c.city].filter(Boolean).join(', '), ice: c.ice, identifiantFiscal: c.if_number, registreCommerce: c.rc_number, telephone: c.phone } };
    // id du document = id de la demande : un double clic ne crée pas de doublon.
    const res = await db.from('documents').insert({ id: o.id, kind: k, number, data: doc, seller_id: o.seller_id });
    if (res.error) { setBusy(''); return notify(res.error.message, 'warning'); }
    const saved = (await db.from('documents').select('number').eq('id', o.id).single()).data?.number ?? number;
    await db.from('seller_orders').update({ status: 'validée', document_number: saved }).eq('id', o.id);
    await db.from('seller_notifications').insert({ seller_id: o.seller_id, message: `${KIND[k]} ${saved} disponible.` });
    setBusy(''); notify(`${saved} envoyé au vendeur.`); void reload();
  };
  const refuse = async (o: Row) => { await db.from('seller_orders').update({ status: 'refusée' }).eq('id', o.id); void reload(); };
  const download = async (d: Doc) => {
    const { data: s } = await db.from('company_settings').select('data').maybeSingle();
    if (s?.data) localStorage.setItem('fp_v2_company', JSON.stringify(s.data));
    printDoc(d, Boolean(d.withStamp), true);
  };
  const toggle = async (id: string, on: boolean) => {
    const q = db.from('seller_articles_map');
    const { error } = on ? await q.insert({ seller_id: seller, article_id: id }) : await q.delete().eq('seller_id', seller).eq('article_id', id);
    if (error) notify(error.message, 'warning'); else void reload();
  };

  return <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
    <PageHeader title={vendor ? 'Mon espace' : 'Demandes vendeurs'} subtitle={vendor ? 'Vos commandes et les documents envoyés.' : 'Validez ou refusez les commandes.'} actions={vendor ? <Button onClick={() => setModal(true)}>Nouvelle commande</Button> : undefined} />
    <Card>{!data.orders.length ? <p>Aucune demande.</p> : <div className="fp-table-wrap"><table className="fp-data-table"><thead><tr><th>Date</th>{!vendor && <th>Vendeur</th>}<th>Type</th><th>Client</th><th>Articles</th><th>Statut</th><th>Actions</th></tr></thead><tbody>
      {data.orders.map((o) => { const d = data.docs.find((x) => x.id === o.id); return <tr key={o.id}>
        <td>{new Date(o.created_at).toLocaleDateString('fr-MA')}</td>{!vendor && <td>{data.sellers.find((s) => s.user_id === o.seller_id)?.full_name}</td>}<td>{KIND[o.kind]}</td><td>{o.client_name}</td>
        <td>{(o.lines as Item[]).map((i) => `${i.qty} × ${i.designation}${i.offert ? ' (offert)' : ''}`).join(', ')}{o.note && <div className="fp-secondary-cell">{o.note}</div>}</td>
        <td>{o.status} {o.document_number}</td>
        <td>{!vendor && o.status === 'en attente' && <>
          <Button disabled={busy === o.id} onClick={() => void validate(o, true)}>Valider avec cachet</Button>
          <Button variant="secondary" disabled={busy === o.id} onClick={() => void validate(o, false)}>Valider sans cachet</Button>
          <Button variant="secondary" onClick={() => void refuse(o)}>Refuser</Button></>}
          {d && <Button variant="secondary" onClick={() => void download(d)}>PDF</Button>}</td>
      </tr>; })}
    </tbody></table></div>}</Card>
    {!vendor && <Card>
      <label className="fp-field"><span className="fp-label">Attribuer des articles à un vendeur</span><select className="fp-select" value={seller} onChange={(e) => setSeller(e.target.value)}><option value="">Choisir…</option>{data.sellers.map((s) => <option key={s.user_id} value={s.user_id}>{s.full_name}</option>)}</select></label>
      {seller && data.articles.map((a) => <label key={a.id} style={{ display: 'block' }}><input type="checkbox" checked={data.map.some((m) => m.seller_id === seller && m.article_id === a.id)} onChange={(e) => void toggle(a.id, e.target.checked)} /> {a.designation}</label>)}
    </Card>}
    {modal && <FormModal title="Nouvelle commande" onClose={() => setModal(false)}><div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <select className="fp-select" aria-label="Type" value={kind} onChange={(e) => setKind(e.target.value)}>{Object.entries(KIND).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      <select className="fp-select" aria-label="Client" value={client} onChange={(e) => setClient(e.target.value)}><option value="">Client…</option>{data.clients.map((c) => <option key={c.id} value={c.id}>{c.company_name || c.name}</option>)}</select>
      {items.map((it, n) => <div key={n} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <select className="fp-select" aria-label="Article" value={it.article_id} onChange={(e) => setItem(n, { article_id: e.target.value, designation: data.articles.find((a) => a.id === e.target.value)?.designation ?? '' })}><option value="">Article…</option>{data.articles.map((a) => <option key={a.id} value={a.id}>{a.designation}</option>)}</select>
        <input className="fp-input" aria-label="Quantité" type="number" min="1" style={{ width: 90 }} value={it.qty} onChange={(e) => setItem(n, { qty: e.target.value })} />
        <label><input type="checkbox" checked={it.offert} onChange={(e) => setItem(n, { offert: e.target.checked })} /> Offert (0 DH)</label>
        {items.length > 1 && <Button variant="secondary" onClick={() => setItems(items.filter((_, i) => i !== n))}>Retirer</Button>}
      </div>)}
      <Button variant="secondary" onClick={() => setItems([...items, blank()])}>Ajouter un article</Button>
      <input className="fp-input" placeholder="Remarque" value={note} onChange={(e) => setNote(e.target.value)} />
      <Button onClick={() => void send()}>Envoyer la demande</Button>
    </div></FormModal>}
  </div>;
}
