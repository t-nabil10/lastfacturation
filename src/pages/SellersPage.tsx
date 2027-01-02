import { SellerArticles } from '../components/SellerArticles';
import { Fragment } from 'react';
import { FormModal } from '../components/ui/FormModal';
import { SellerClients } from '../components/SellerClients';
import { useEffect, useState } from 'react';
import { Button, Card, PageHeader } from '../components/ui/primitives';
import { Input, line, stack } from '../components/ui/fields';
import { useAuth } from '../app/providers/AuthProvider';
import { useToast } from '../app/providers/ToastProvider';
import { getSupabaseClient } from '../services/supabase/supabaseClient';
import { Table, add, c, dh, remaining, type Inv } from '../services/finance';

const PERMS = [['client_write','Ajouter/modifier des clients'],['invoice_create','Créer une facture'],['quote_create','Créer un devis'],['quote_convert','Convertir un devis'],['bl_create','Créer un BL'],['credit_create','Créer un avoir'],['payment_record','Enregistrer un paiement'],['price_edit','Modifier prix, TVA, lignes libres'],['discount','Appliquer des remises']];
type Seller = { user_id: string; code: string; full_name: string; email: string; phone: string; address: string; city: string; status: string; created_at: string };
const empty = { full_name: '', email: '', phone: '', address: '', city: '', password: '' };

export function SellersPage() {
  const real = useAuth().session?.mode === 'authorized';
  const { notify } = useToast();
  const db = real ? getSupabaseClient() : null;
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [perms, setPerms] = useState<Record<string, Record<string, boolean>>>({});
  const [docs, setDocs] = useState<(Inv & { seller?: string })[]>([]);
  const [logs, setLogs] = useState<{ seller_id: string; action: string; created_at: string }[]>([]);
  const [form, setForm] = useState<Record<string, string>>(empty);
  const [editing, setEditing] = useState(''); const [open, setOpen] = useState(''); const [q, setQ] = useState('');
  const [text, setText] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState('');

  const load = async () => {
    if (!db) return;
    const [s, p, d, l] = await Promise.all([db.from('sellers').select('*').order('code'), db.from('seller_permissions').select('*'), db.from('documents').select('seller_id,data'), db.from('seller_activity_logs').select('*').order('created_at', { ascending: false }).limit(200)]);
    if (s.error) return notify(s.error.message, 'warning');
    setSellers(s.data as Seller[]); setPerms(Object.fromEntries((p.data ?? []).map((x) => [x.seller_id, x.perms])));
    setDocs((d.data ?? []).map((x) => ({ ...(x.data as Inv), seller: x.seller_id }))); setLogs(l.data ?? []);
  };
  useEffect(() => { void load(); }, [real]);
  const done = async (error: { message: string } | null, ok: string) => { if (error) notify(error.message, 'warning'); else { notify(ok); await load(); } return !error; };
  const invoke = async (body: unknown) => {
    const { error } = await db!.functions.invoke('seller-admin', { body: body as Record<string, unknown> });
    return done(error, 'Accès enregistré.');
  };
  const [modal, setModal] = useState(false);
  const submit = async () => {
    const { password, ...profile } = form;
    if (!profile.full_name || !profile.email) return notify('Nom et email obligatoires.', 'warning');
    const { email, ...editable } = profile;
    const ok = editing ? await done((await db!.from('sellers').update(editable).eq('user_id', editing)).error, 'Vendeur modifié.') : await invoke({ action: 'create', email, password, profile });
    if (ok) { setForm(empty); setEditing(''); setModal(false); }
  };
  if (!real) return <div style={stack}><PageHeader title="Gestion des vendeurs" subtitle="Disponible en mode réel uniquement (comptes Supabase Auth)."/></div>;
  const inPeriod = (d: Inv) => (!from || d.date >= from) && (!to || d.date <= to);
  return <div style={stack}>
    <PageHeader title="Gestion des vendeurs" subtitle="Comptes, autorisations et activité." actions={<Button onClick={() => { setForm(empty); setEditing(''); setModal(true); }}>Nouveau vendeur</Button>}/>
    {modal && <FormModal title="Vendeur" onClose={() => setModal(false)}><div className="fp-form-grid">{[['full_name','Nom et prénom'],['email','Email'],['phone','Téléphone'],['address','Adresse'],['city','Ville'],['password','Mot de passe (10 caractères min.)']].filter(([k]) => !editing || (k !== 'email' && k !== 'password'))
      .map(([k, t]) => <Input key={k} label={t} type={k === 'password' ? 'password' : 'text'} value={form[k]} set={(v) => setForm({ ...form, [k]: v })}/>)}</div>
      <Button onClick={() => void submit()}>{editing ? 'Enregistrer' : 'Créer le vendeur'}</Button></FormModal>}
    <Card><Input label="Recherche (nom, code, email, statut)" value={q} set={setQ}/>
<div className="fp-table-wrap"><table className="fp-data-table"><thead><tr><th>Code</th><th>Nom</th><th>Email</th><th>Statut</th><th>Actions</th></tr></thead><tbody>
      {sellers.filter((s) => `${s.full_name} ${s.code} ${s.email} ${s.status}`.toLowerCase().includes(q.toLowerCase())).map((s) => <Fragment key={s.user_id}>
        <tr><td><span className="fp-primary-cell">{s.code}</span></td><td>{s.full_name}</td><td>{s.email}</td><td>{s.status}</td><td><Button variant="secondary" onClick={() => setOpen(open === s.user_id ? '' : s.user_id)}>Gérer</Button></td></tr>
        {open === s.user_id && <tr><td colSpan={5}><SellerArticles sellerId={s.user_id} />
          <p>{s.phone} · {s.address} {s.city} · créé le {s.created_at.slice(0, 10)}</p>
          <div style={line}>{['actif','suspendu','désactivé'].map((st) => <Button key={st} variant="secondary" disabled={s.status === st} onClick={async () => done((await db!.from('sellers').update({ status: st }).eq('user_id', s.user_id)).error, 'Statut mis à jour.')}>{st}</Button>)}
            <Button variant="secondary" onClick={() => { setEditing(s.user_id); setForm({ ...empty, ...s }); setModal(true); }}>Modifier</Button></div>
          {PERMS.map(([k, t]) => <label key={k} style={{ display: 'block' }}><input type="checkbox" checked={!!perms[s.user_id]?.[k]} onChange={async (e) => done((await db!.from('seller_permissions').upsert({ seller_id: s.user_id, perms: { ...perms[s.user_id], [k]: e.target.checked } })).error, 'Autorisations mises à jour.')}/> {t}</label>)}
          <SellerClients sellerId={s.user_id}/>
          <Input label="Message ou nouveau mot de passe" value={text} set={setText}/>
          <div style={line}><Button onClick={async () => { if (text && await done((await db!.from('seller_notifications').insert({ seller_id: s.user_id, message: text })).error, 'Message envoyé.')) setText(''); }}>Envoyer le message</Button>
            <Button variant="secondary" onClick={async () => { if (await invoke({ action: 'reset', id: s.user_id, password: text })) setText(''); }}>Réinitialiser le mot de passe</Button></div>
          {logs.filter((x) => x.seller_id === s.user_id).slice(0, 10).map((x) => <p key={x.created_at + x.action}><small>{x.created_at.slice(0, 16).replace('T', ' ')} · {x.action}</small></p>)}
        </td></tr>}</Fragment>)}
</tbody></table></div>
      {!sellers.length && <p>Aucun vendeur.</p>}</Card>
    <Card><div className="fp-form-grid"><Input label="Du" type="date" value={from} set={setFrom}/><Input label="Au" type="date" value={to} set={setTo}/></div></Card>
    <Table title="Statistiques vendeurs" period={`${from || 'début'} au ${to || 'ce jour'}`} head={['Vendeur','Facturé TTC','Encaissé','Reste à ce jour','Factures','Devis','BL','Avoirs']}
      rows={sellers.map((s) => { const own = docs.filter((d) => d.seller === s.user_id), per = own.filter(inPeriod), inv = own.filter((d) => d.kind === 'commerciale');
        return [s.full_name, dh(add(per.filter((d) => d.kind === 'commerciale').map((d) => c(d.totalTTC)))), dh(add(inv.flatMap((d) => d.payments ?? []).filter((p) => (!from || p.date >= from) && (!to || p.date <= to)).map((p) => c(p.amount)))),
          dh(add(inv.map((d) => remaining(d, docs)))), ...['commerciale','devis','bl','avoir'].map((k) => String(per.filter((d) => d.kind === k).length))]; })}/>
  </div>;
}
