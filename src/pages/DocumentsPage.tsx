import { pdfName } from '../components/documents/fileName';
import { PreviewModal } from '../components/documents/PreviewModal';
import { pdfUrl } from '../components/documents/printDoc';
import { Copy, Download, Edit3, Eye, FileText, Plus, Search, Stamp, Trash2, Wallet } from 'lucide-react';
import { useCan } from '../services/permissions';
import { ICE_ERROR, isValidIce } from '../services/ice';
import { Fragment, useEffect, useState } from 'react';
import { Button, Card, PageHeader } from '../components/ui/primitives';
import { useAuth } from '../app/providers/AuthProvider';
import { useToast } from '../app/providers/ToastProvider';
import { getSupabaseClient } from '../services/supabase/supabaseClient';
import { loadCompany } from '../components/documents/company';
// @ts-expect-error module JavaScript fourni
import { renderInvoices, registerLogos, setRenderContext } from '../pdf/pdf-generator.js';

const KINDS = { commerciale: ['Factures','FA'], devis: ['Devis','DEV'], bl: ['Bons de livraison','BL'], avoir: ['Avoirs','AVR'] } as const;
type Kind = keyof typeof KINDS;
const MODELS = ['pro','simple','modern','sobre','azur','ardoise','emeraude','bordeaux','prune','tuiles'];
type Line = { designation: string; quantite: string; prixHT: string; tva: number; unite?: string };
type Pay = { date: string; amount: number; method: string; reference: string };
export type Doc = { id: string; kind: Kind; number: string; date: string; model: string; totalTTC: number; lines: (Omit<Line, 'quantite' | 'prixHT'> & { quantite: number; prixHT: number; totalHT: number })[];
  clientId?: string; sourceId?: string; status?: string; echeance?: string; remise?: number; payments?: Pay[]; exonere?: boolean; [k: string]: unknown };
const STATUS: Record<Kind, string[]> = { commerciale: [], devis: ['Brouillon','Envoyé','Accepté','Refusé','Expiré','Converti'], bl: ['Brouillon','Préparé','Livré','Annulé'], avoir: ['Brouillon','Validé','Annulé'] };
const NOPAY = { amount: '', method: 'Espèces', reference: '' };
const today = () => new Date().toLocaleDateString('en-CA');
const sum = (list: number[]) => list.reduce((a, b) => a + Math.round(b * 100), 0) / 100;
export function totals(lines: Line[], remise: number, exonere: boolean) {
  const bases = new Map<number, number>();
  const out = lines.map((l) => {
    const cents = Math.round(Math.round(Number(l.prixHT) * 100) * Number(l.quantite)), tva = exonere ? 0 : l.tva;
    bases.set(tva, (bases.get(tva) ?? 0) + cents);
    return { designation: l.designation, unite: l.unite ?? '', quantite: Number(l.quantite), prixHT: Number(l.prixHT), tva, totalHT: cents / 100 };
  });
  const tva = [...bases].map(([rate, gross]) => { const base = Math.round(gross * (100 - remise) / 100); return { rate, base: base / 100, amount: Math.round(base * rate / 100) / 100 }; });
  const grossHT = sum(out.map((l) => l.totalHT)), totalHT = sum(tva.map((t) => t.base));
  return { lines: out, tva, grossHT, totalHT, totalTTC: sum([totalHT, ...tva.map((t) => t.amount)]), remise,
    commercialDiscount: remise > 0 ? { amount: sum([grossHT, -totalHT]), type: 'percent', value: remise, label: 'remise' } : undefined };
}
export const nextNumber = (all: Doc[], kind: Kind) => {
  const prefix = `${KINDS[kind][1]}-${today().slice(0, 4)}-`;
  return prefix + String(Math.max(0, ...all.filter((d) => d.number.startsWith(prefix)).map((d) => Number(d.number.slice(prefix.length)))) + 1).padStart(4, '0');
};
const read = <T,>(key: string): T[] => { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; } };
const blank = (): Line => ({ designation: '', quantite: '1', prixHT: '', tva: 20 });

export function DocumentsPage({ kind }: { kind: Kind }) {
  const real = useAuth().session?.mode === 'authorized';
  const { notify } = useToast();
  const store = real ? 'fp_v2_documents' : 'fp_v2_demo_documents';
  const { vendor, can } = useCan();
  const allowed = can({ commerciale: 'invoice_create', devis: 'quote_create', bl: 'bl_create', avoir: 'credit_create' }[kind]);
  const [docs, setDocs] = useState<Doc[]>(() => (real ? [] : read<Doc>(store)));
  const [editing, setEditing] = useState<Doc | null>(null);
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState('');
  const [query, setQuery] = useState('');
  const [paying, setPaying] = useState('');
  const [remise, setRemise] = useState('0');
  const [echeance, setEcheance] = useState('');
  const [pay, setPay] = useState<Record<string, { amount: string; method: string; reference: string }>>({});

  const fetchDocs = async (): Promise<Doc[] | null> => {
    if (!real) return read<Doc>(store);
    const db = getSupabaseClient(); if (!db) return null;
    const { data, error } = await db.from('documents').select('data').order('created_at', { ascending: false });
    if (error) { notify(`Lecture impossible : ${error.message}`, 'warning'); return null; }
    return data.map((r) => r.data as Doc);
  };
  const row = (d: Doc) => ({ id: d.id, kind: d.kind, number: d.number, data: d });
  // Écrit un ou plusieurs documents en une seule opération.
  const put = async (changed: Doc[], all: Doc[]) => {
    // Nouveaux documents (création, conversion, duplication) : ICE des instantanés contrôlés.
    const ice = (p: unknown) => (p as { ice?: string } | undefined)?.ice;
    if (changed.some((c) => !all.some((d) => d.id === c.id) && !(isValidIce(ice(c.client)) && isValidIce(ice(c.entrepreneur))))) { notify(ICE_ERROR, 'warning'); return false; }
    if (real) {
      const { error } = await getSupabaseClient()!.from('documents').upsert(changed.map(row));
      if (error) { notify(`Enregistrement impossible : ${error.message}`, 'warning'); return false; }
    }
    const next = [...changed.filter((c) => !all.some((d) => d.id === c.id)), ...all.map((d) => changed.find((c) => c.id === d.id) ?? d)];
    if (!real) localStorage.setItem(store, JSON.stringify(next));
    setDocs((real && await fetchDocs()) || next); return true;
  };
  useEffect(() => { void (async () => {
    let all = await fetchDocs(); if (!all) return;
    if (real && (await getSupabaseClient()!.rpc('is_admin')).data === true) { // reprise des documents créés auparavant dans ce navigateur
      const missing = read<Doc>(store).filter((l) => !all!.some((d) => d.id === l.id || d.number === l.number));
      if (missing.length) { const { error } = await getSupabaseClient()!.from('documents').insert(missing.map(row)); if (!error) all = [...missing, ...all]; }
    }
    setDocs(all);
  })(); }, [real]);

  const credited = (id: string, all: Doc[], except?: string) => sum(all.filter((d) => d.kind === 'avoir' && d.sourceId === id && d.status !== 'Annulé' && d.id !== except).map((d) => d.totalTTC));
  const remaining = (d: Doc, all = docs) => sum([d.totalTTC, -credited(d.id, all), ...(d.payments ?? []).map((p) => -p.amount)]);
  const payStatus = (d: Doc) => { const r = remaining(d); return r <= 0 ? 'Payée' : d.echeance && d.echeance < today() ? 'En retard' : r < d.totalTTC ? 'Partiellement payée' : 'Non payée'; };
  const locked = (d: Doc) => !!d.payments?.length || d.status === 'Converti' || docs.some((x) => x.sourceId === d.id);
  const reset = () => { setOpen(false); setEditing(null); setLines([blank()]); setClientId(''); setSource(''); setRemise('0'); setEcheance(''); };
  const startEdit = (d: Doc) => { setOpen(true); setEditing(d); setClientId(d.clientId ?? ''); setSource(d.sourceId ?? ''); setRemise(String(d.remise ?? 0)); setEcheance(d.echeance ?? ''); setModel(d.model);
    setLines(d.lines.map((l) => ({ designation: l.designation, quantite: String(l.quantite), unite: String((l as { unite?: string }).unite ?? ''), prixHT: String(l.prixHT), tva: l.tva }))); window.scrollTo(0, 0); };
  const pickSource = (id: string) => { setSource(id); const d = docs.find((x) => x.id === id); if (!d) return; setClientId(d.clientId ?? ''); setRemise(String(d.remise ?? 0));
    setLines(d.lines.map((l) => ({ designation: l.designation, quantite: String(l.quantite), unite: String((l as { unite?: string }).unite ?? ''), prixHT: String(l.prixHT), tva: l.tva }))); };
  const remove = async (d: Doc) => {
    if (!window.confirm(`Supprimer ${d.number} ?`)) return;
    if (real) { const { error } = await getSupabaseClient()!.from('documents').delete().eq('id', d.id); if (error) return notify(error.message, 'warning'); }
    const next = docs.filter((x) => x.id !== d.id); if (!real) localStorage.setItem(store, JSON.stringify(next)); setDocs(next);
  };
  const addPayment = async (d: Doc) => {
    const p = pay[d.id], amount = Math.round(Number(p?.amount) * 100) / 100, all = await fetchDocs(); if (!all) return;
    const fresh = all.find((x) => x.id === d.id)!;
    if (!(amount > 0) || amount > remaining(fresh, all)) return notify('Montant invalide ou supérieur au reste à payer.', 'warning');
    if (await put([{ ...fresh, payments: [...(fresh.payments ?? []), { date: today(), amount, method: p.method || 'Espèces', reference: p.reference || '' }] }], all)) { setPay({ ...pay, [d.id]: { amount: '', method: p.method, reference: '' } }); notify('Paiement enregistré.'); }
  };
  const convert = async (d: Doc) => {
    const all = await fetchDocs(); if (!all) return;
    if (all.some((x) => x.kind === 'commerciale' && x.sourceId === d.id)) return notify('Ce devis est déjà converti.', 'warning');
    const invoice: Doc = { ...d, id: crypto.randomUUID(), kind: 'commerciale', number: nextNumber(all, 'commerciale'), date: today(), sourceId: d.id, status: undefined, payments: [] };
    if (await put([invoice, { ...d, status: 'Converti' }], all)) notify(`${invoice.number} créée.`);
  };
  const [clients, setClients] = useState<Record<string, string>[]>([]);
  const [articles, setArticles] = useState<Record<string, string>[]>([]);
  const [clientId, setClientId] = useState('');
  const [source, setSource] = useState('');
  const [model, setModel] = useState('pro');
  const [lines, setLines] = useState<Line[]>([blank()]);

  useEffect(() => {
    const db = real ? getSupabaseClient() : null;
    if (!db) { setClients(read('fp_v2_clients')); setArticles(read('fp_v2_articles')); return; }
    void db.from('clients').select('*').then(({ data }) => setClients(data ?? []));
    void db.rpc('is_admin').then(async ({ data: admin }) => { const { data } = admin ? await db.from('articles').select('*') : await db.rpc('seller_articles'); setArticles((data ?? []) as Record<string, string>[]); });
  }, [real]);

  const edit = (i: number, patch: Partial<Line>) => setLines(lines.map((l, j) => j === i ? { ...l, ...patch } : l));
  const create = async (confirmed = false) => {
    const all = await fetchDocs(); if (!all) return;
    const company = loadCompany(), c = clients.find((x) => x.id === clientId), src = all.find((d) => d.id === source);
    const keep = editing && (!c || editing.clientId === clientId);
    if (!company.nom) return notify('Renseignez d’abord la société dans Paramètres.', 'warning');
    if (!c && !keep) return notify('Choisissez un client.', 'warning');
    if (kind === 'avoir' && !src) return notify('Choisissez la facture à créditer.', 'warning');
    const r = Number(remise);
    if (!(r >= 0 && r <= 100) || lines.some((l) => !l.designation.trim() || !(Number(l.quantite) > 0) || !(Number(l.prixHT) >= 0))) return notify('Vérifiez les lignes et la remise.', 'warning');
    const exonere = editing || src ? !!(editing ?? src)!.exonere : company.exonere;
    const t = totals(lines, r, exonere);
    if (kind === 'avoir' && t.totalTTC > sum([src!.totalTTC, -credited(src!.id, all, editing?.id), ...(src!.payments ?? []).map((p) => -p.amount)])) return notify('L’avoir dépasse le reste à payer de la facture.', 'warning');
    const doc: Doc = { ...(editing ?? { id: crypto.randomUUID(), kind, number: nextNumber(all, kind), date: today(), status: STATUS[kind][0], payments: [],
        entrepreneur: { ...company, logo: undefined, cachet: undefined, prenom: '', showEmail: true }, legal: exonere ? 'TVA non applicable' : '' }),
      ...t, model, echeance, exonere, clientId: keep ? editing!.clientId : clientId, sourceId: source || undefined, avoirDeNumero: src?.number, avoirDeDate: src?.date,
      client: keep ? editing!.client : { nom: c!.company_name || c!.name, adresse: [c!.address, c!.city].filter(Boolean).join(', '), ice: c!.ice, identifiantFiscal: c!.if_number, registreCommerce: c!.rc_number, telephone: c!.phone } };
    if (!confirmed) { setPreview(pdfUrl(doc, true)); return; }
    setPreview('');
    const iceOf = (p: unknown) => (p as { ice?: string } | undefined)?.ice;
    if (!isValidIce(iceOf(doc.client)) || !isValidIce(iceOf(doc.entrepreneur))) return notify(ICE_ERROR, 'warning');
    if (await put([doc], all)) { reset(); notify(`${doc.number} enregistré.`); }
  };

  const pdf = (doc: Doc, withStamps: boolean, download: boolean) => {
    const { logo, cachet } = loadCompany();
    registerLogos(logo ? [{ id: 'societe', data: logo }] : []);
    setRenderContext({ withStamps, stamps: cachet ? { societe: { cachet: { data: cachet } } } : {} });
    localStorage.removeItem('fp_modele');
    const url = URL.createObjectURL(new Blob([renderInvoices([{ ...doc, entrepreneurId: 'societe', logoId: logo ? 'societe' : 'none' }], '', 'qr')], { type: 'application/pdf' }));
    if (download) { const a = document.createElement('a'); a.href = url; a.download = pdfName(doc); a.click(); } else window.open(url, '_blank');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  const select = (label: string, value: string, set: (v: string) => void, options: [string, string][]) =>
    <label className="fp-field"><span className="fp-label">{label}</span><select className="fp-select" aria-label={label} value={value} onChange={(e) => set(e.target.value)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>;

  const ofKind = docs.filter((d) => d.kind === kind);
  const clientName = (d: Doc) => String((d.client as { nom?: string })?.nom ?? '');
  const shown = ofKind.filter((d) => `${d.number} ${clientName(d)}`.toLowerCase().includes(query.toLowerCase()));
  const icon = (label: string, node: React.ReactNode, on: () => void) => <button type="button" title={label} aria-label={label} onClick={on}>{node}</button>;

  return <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
    <PageHeader title={KINDS[kind][0]} subtitle={real ? 'Documents enregistrés dans Supabase.' : 'Mode démonstration : documents enregistrés dans ce navigateur.'} actions={<Button disabled={!allowed} onClick={() => { reset(); setOpen(true); }}><Plus size={16}/> Nouveau</Button>} />
    <Card>
      <div className="fp-list-toolbar"><div className="fp-search-box"><Search size={17}/><input className="fp-input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher numéro, client…"/></div></div>
      {!shown.length ? <div className="fp-empty"><div className="fp-empty-icon"><FileText size={26}/></div><h2 className="fp-empty-title">{ofKind.length ? 'Aucun résultat' : 'Aucun document pour le moment'}</h2></div> :
      <div className="fp-table-wrap"><table className="fp-data-table"><thead><tr><th>Numéro</th><th>Client</th><th>Date</th><th>Total TTC</th><th>{kind === 'commerciale' ? 'Paiement' : 'Statut'}</th><th>Actions</th></tr></thead><tbody>
        {shown.map((d) => <Fragment key={d.id}><tr>
          <td><span className="fp-primary-cell">{d.number}</span></td><td>{clientName(d)}</td><td>{d.date}</td><td className="tabular-nums">{d.totalTTC.toFixed(2)} DH</td>
          <td>{kind === 'commerciale' ? <>{payStatus(d)}<div className="fp-secondary-cell">reste {Math.max(0, remaining(d)).toFixed(2)} DH</div></> : select('Statut', d.status ?? STATUS[kind][0], (v) => void put([{ ...d, status: v }], docs), STATUS[kind].filter((v) => v !== 'Converti' || d.status === v).map((v) => [v, v]))}</td>
          <td><div className="fp-row-actions">
            {!locked(d) && !vendor && icon('Modifier', <Edit3 size={16}/>, () => startEdit(d))}
            {icon('Aperçu', <Eye size={16}/>, () => void pdf(d, true, false))}
            {icon('PDF avec cachet', <Stamp size={16}/>, () => void pdf(d, true, true))}
            {icon('Sans cachet', <Download size={16}/>, () => void pdf(d, false, true))}
            {kind === 'commerciale' && icon('Paiements', <Wallet size={16}/>, () => setPaying(paying === d.id ? '' : d.id))}
            {kind === 'devis' && can('quote_create') && icon('Dupliquer', <Copy size={16}/>, () => void put([{ ...d, id: crypto.randomUUID(), number: nextNumber(docs, 'devis'), date: today(), status: 'Brouillon' }], docs))}
            {!locked(d) && !vendor && kind !== 'commerciale' && icon('Supprimer', <Trash2 size={16}/>, () => void remove(d))}
          </div>{kind === 'devis' && d.status === 'Accepté' && can('quote_convert') && <Button onClick={() => void convert(d)}>Convertir en facture</Button>}</td>
        </tr>
      {paying === d.id && <tr><td colSpan={6}><div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, width: '100%' }}>
        {(d.payments ?? []).map((p, i) => <small key={i} style={{ width: '100%' }}>{p.date} · {p.amount.toFixed(2)} DH · {p.method} {p.reference}</small>)}
        {remaining(d) > 0 && can('payment_record') && <>{([['amount','Montant'],['reference','Référence']] as const).map(([k, t]) => <input key={k} className="fp-input" style={{ width: 130 }} aria-label={t} placeholder={t} value={pay[d.id]?.[k] ?? ''} onChange={(e) => setPay({ ...pay, [d.id]: { ...(pay[d.id] ?? NOPAY), [k]: e.target.value } })}/>)}
        {select('Mode', pay[d.id]?.method ?? 'Espèces', (v) => setPay({ ...pay, [d.id]: { ...(pay[d.id] ?? NOPAY), method: v } }), ['Espèces','Chèque','Virement','Effet','Carte'].map((v) => [v, v]))}
        <Button onClick={() => void addPayment(d)}>Ajouter paiement</Button></>}
      </div></td></tr>}
        </Fragment>)}
      </tbody></table></div>}
      <div className="fp-table-footer">{shown.length} document(s) affiché(s)</div>
    </Card>
    {open && <div className="fp-modal-backdrop" role="presentation"><section className="fp-modal" role="dialog" aria-modal="true" aria-label={KINDS[kind][0]}>
      <header className="fp-modal-header"><div><h2>{editing ? `Modifier ${editing.number}` : `Nouveau : ${KINDS[kind][0]}`}</h2></div></header>
      <div className="fp-modal-content" style={{ overflowY: 'auto', maxHeight: '65vh' }}>
      <div className="fp-form-grid">
        {select('Client', clientId, setClientId, [['', '— Choisir —'], ...clients.map((c): [string, string] => [c.id, c.company_name || c.name])])}
        {select('Modèle', model, setModel, MODELS.map((m) => [m, m]))}
        <label className="fp-field"><span className="fp-label">Remise (%)</span><input className="fp-input" aria-label="Remise" type="number" min="0" max="100" value={remise} onChange={(e) => setRemise(e.target.value)}/></label>
        {kind === 'commerciale' && <label className="fp-field"><span className="fp-label">Échéance</span><input className="fp-input" type="date" value={echeance} onChange={(e) => setEcheance(e.target.value)}/></label>}
        {(kind === 'avoir' || kind === 'bl') && select(kind === 'bl' ? 'Devis ou facture (optionnel)' : 'Facture liée', source, pickSource, [['', '— Choisir —'], ...docs.filter((d) => d.kind === 'commerciale' || (kind === 'bl' && d.kind === 'devis')).map((d): [string, string] => [d.id, d.number])])}
      </div>
      {lines.map((l, i) => <div className="fp-form-grid" key={i} style={{ marginBlock: 12 }}>
        {select('Article', '', (id) => { const a = articles.find((x) => x.id === id); if (a) edit(i, { designation: a.designation, unite: a.unit ?? '', prixHT: String(a.selling_price_ht ?? ''), tva: Number(a.vat_rate) }); }, [['', 'Saisie libre'], ...articles.map((a): [string, string] => [a.id, a.designation])])}
        {([['designation','Désignation','text'],['quantite','Quantité','number'],['unite','Unité','text'],['prixHT','Prix unitaire HT','number']] as const).map(([k, t, type]) => <label className="fp-field" key={k}><span className="fp-label">{t}</span><input className="fp-input" aria-label={t} type={type} min="0" value={l[k]} onChange={(e) => edit(i, { [k]: e.target.value })}/></label>)}
        {select('TVA', String(l.tva), (v) => edit(i, { tva: Number(v) }), [0,7,10,14,20].map((v) => [String(v), `${v} %`]))}
        {lines.length > 1 && <Button variant="secondary" onClick={() => setLines(lines.filter((_, j) => j !== i))}>Retirer la ligne</Button>}
      </div>)}
        <Button variant="secondary" onClick={() => setLines([...lines, blank()])}>Ajouter une ligne</Button>
      </div>
      <footer className="fp-modal-footer"><Button variant="secondary" onClick={reset}>Annuler</Button><Button disabled={!allowed} onClick={() => void create()}>Prévisualiser</Button></footer>
    </section></div>}
    {preview && <PreviewModal files={[{ name: 'le document', url: preview }]} onBack={() => setPreview('')} onConfirm={() => void create(true)} />}
  </div>;
}
