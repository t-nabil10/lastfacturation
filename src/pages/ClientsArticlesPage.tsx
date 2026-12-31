import { useCan } from '../services/permissions';
import { ICE_ERROR, isValidIce } from '../services/ice';
import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Building2, Edit3, Package, Plus, Search, Trash2, UserRound, X } from 'lucide-react';
import { Badge, Button, Card, PageHeader } from '../components/ui/primitives';
import { getSupabaseClient } from '../services/supabase/supabaseClient';
import { useToast } from '../app/providers/ToastProvider';
import { useAuth } from '../app/providers/AuthProvider';

type Client = { id: string; client_type: 'individual' | 'company'; name: string; company_name: string; tax_identifier: string; ice: string; if_number: string; rc_number: string; address: string; city: string; country: string; phone: string; email: string; notes: string; created_at: string; updated_at: string };
type Article = { id: string; reference: string; designation: string; description: string; category: string; article_type: 'product' | 'service'; unit: string; purchase_price: number | ''; selling_price_ht: number | ''; vat_rate: number; is_active: boolean; created_at: string; updated_at: string };
type Kind = 'clients' | 'articles';
const CLIENT_KEY = 'fp_v2_clients';
const ARTICLE_KEY = 'fp_v2_articles';
const emptyClient = (): Omit<Client, 'id'|'created_at'|'updated_at'> => ({ client_type: 'individual', name: '', company_name: '', tax_identifier: '', ice: '', if_number: '', rc_number: '', address: '', city: '', country: 'Maroc', phone: '', email: '', notes: '' });
const emptyArticle = (): Omit<Article, 'id'|'created_at'|'updated_at'> => ({ reference: '', designation: '', description: '', category: '', article_type: 'product', unit: 'unité', purchase_price: '', selling_price_ht: '', vat_rate: 20, is_active: true });
const textKeys = ['company_name','tax_identifier','ice','if_number','rc_number','address','city','phone','email','notes','reference','description','category','purchase_price','selling_price_ht'];
const fromRow = (r: Record<string, unknown>) => { textKeys.forEach(k => { if (r[k] === null) r[k] = ''; }); return r; };
const money = (v: number | '') => v === '' ? '—' : new Intl.NumberFormat('fr-MA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v) + ' DH';

export function ClientsArticlesPage({ kind }: { kind: Kind }) {
  const isClients = kind === 'clients';
  const { session } = useAuth();
  const { notify } = useToast();
  const [clients, setClients] = useState<Client[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [clientForm, setClientForm] = useState(emptyClient());
  const [articleForm, setArticleForm] = useState(emptyArticle());
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('recent');

  const real = session?.mode === 'authorized';
  const db = real ? getSupabaseClient() : null;

  const { vendor, can } = useCan();
  const canAdd = !vendor || (isClients && can('client_write'));

  const reload = async () => {
    if (real) {
      if (!db) return;
      const { data, error } = vendor && !isClients ? await db.rpc('seller_articles') : await db.from(kind).select('*').order('created_at', { ascending: false });
      if (error) { notify(`Lecture impossible : ${error.message}`, 'warning'); return; }
      const rows = data.map(fromRow) as never[];
      if (isClients) setClients(rows); else setArticles(rows);
      return;
    }
    try {
      setClients(JSON.parse(localStorage.getItem(CLIENT_KEY) || '[]'));
      setArticles(JSON.parse(localStorage.getItem(ARTICLE_KEY) || '[]'));
    } catch { setClients([]); setArticles([]); }
  };
  useEffect(() => { void reload(); }, [real, kind, vendor]);
  const list = isClients ? clients : articles;
  const filtered = useMemo(() => [...list].filter((raw) => {
    const item = raw as Client & Article;
    const haystack = isClients ? [item.name, item.company_name, item.phone, item.email, item.ice, item.if_number, item.rc_number] : [item.reference, item.designation, item.category, item.description];
    const matches = haystack.some((v) => String(v || '').toLowerCase().includes(query.toLowerCase()));
    const typeMatches = filter === 'all' || (isClients ? item.client_type === filter : item.article_type === filter);
    return matches && typeMatches;
  }).sort((a, b) => {
    if (sort === 'recent') return b.created_at.localeCompare(a.created_at);
    const label = (r: Client | Article) => ('name' in r ? r.name : r.designation);
    return label(a).localeCompare(label(b), 'fr');
  }), [list, query, filter, sort, isClients]);

  const openNew = () => { setEditing(null); setClientForm(emptyClient()); setArticleForm(emptyArticle()); setModal(true); };
  const openEdit = (raw: Client | Article) => {
    setEditing(raw.id);
    if (isClients) setClientForm({ ...(raw as Client) }); else setArticleForm({ ...(raw as Article) });
    setModal(true);
  };
  const remove = async (id: string) => {
    if (!window.confirm('Confirmer la suppression définitive de cet élément ?')) return;
    if (real) {
      const { error } = await db!.from(kind).delete().eq('id', id);
      if (error) { notify(`Suppression impossible : ${error.message}`, 'warning'); return; }
      await reload(); notify('Élément supprimé.'); return;
    }
    const key = isClients ? CLIENT_KEY : ARTICLE_KEY;
    const next = list.filter((item) => item.id !== id);
    localStorage.setItem(key, JSON.stringify(next)); reload(); notify('Élément supprimé.');
  };
  const persist = async (key: string, next: unknown[]) => {
    if (!real) { localStorage.setItem(key, JSON.stringify(next)); return true; }
    const row: Record<string, unknown> = { ...(isClients ? clientForm : articleForm) };
    ['id','user_id','created_at','updated_at'].forEach(k => delete row[k]);
    ['purchase_price','selling_price_ht'].forEach(k => { if (row[k] === '') row[k] = null; });
    const { error } = editing ? await db!.from(kind).update(row).eq('id', editing) : await db!.from(kind).insert(row);
    if (error) notify(`Enregistrement impossible : ${error.message}`, 'warning');
    return !error;
  };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (isClients && !isValidIce(clientForm.ice)) { notify(ICE_ERROR, 'warning'); return; }
    const now = new Date().toISOString();
    if (isClients) {
      if (!clientForm.name.trim()) { notify('Le nom du client est obligatoire.', 'warning'); return; }
      const duplicate = clients.some((c) => c.id !== editing && c.ice && c.ice === clientForm.ice);
      if (duplicate) { notify('Un client avec cet ICE existe déjà.', 'warning'); return; }
      const next = editing ? clients.map((c) => c.id === editing ? { ...c, ...clientForm, updated_at: now } : c) : [{ ...clientForm, id: crypto.randomUUID(), created_at: now, updated_at: now }, ...clients];
      if (!await persist(CLIENT_KEY, next)) return;
    } else {
      if (!articleForm.designation.trim()) { notify('La désignation est obligatoire.', 'warning'); return; }
      if (articleForm.selling_price_ht !== '' && Number(articleForm.selling_price_ht) < 0) { notify('Le prix de vente ne peut pas être négatif.', 'warning'); return; }
      const duplicate = articles.some((a) => a.id !== editing && a.reference && a.reference.toLowerCase() === articleForm.reference.trim().toLowerCase());
      if (duplicate) { notify('Cette référence existe déjà.', 'warning'); return; }
      const next = editing ? articles.map((a) => a.id === editing ? { ...a, ...articleForm, updated_at: now } : a) : [{ ...articleForm, id: crypto.randomUUID(), created_at: now, updated_at: now }, ...articles];
      if (!await persist(ARTICLE_KEY, next)) return;
    }
    reload(); setModal(false); notify(editing ? 'Modification enregistrée.' : 'Élément ajouté avec succès.');
  };

  return <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
    <PageHeader title={isClients ? 'Clients' : 'Articles'} subtitle={isClients ? 'Gérez vos clients et leurs coordonnées commerciales et fiscales.' : 'Gérez votre catalogue de produits et prestations.'} actions={canAdd && <Button onClick={openNew}><Plus size={16}/> {isClients ? 'Nouveau client' : 'Nouvel article'}</Button>} />
    <div className="fp-banner"><div className="fp-banner-left"><Building2 size={18} className="fp-banner-icon"/><span><strong>{real ? 'Mode réel' : 'Mode démonstration'} :</strong> {real ? 'données enregistrées dans Supabase.' : 'données enregistrées uniquement dans ce navigateur.'}</span></div><Badge tone={real ? 'success' : 'warning'}>{real ? 'Supabase' : 'Démo'}</Badge></div>
    <Card>
      <div className="fp-list-toolbar"><div className="fp-search-box"><Search size={17}/><input className="fp-input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={isClients ? 'Rechercher nom, téléphone, ICE, email…' : 'Rechercher référence, désignation, catégorie…'}/></div><select className="fp-select fp-filter-select" aria-label="Trier" value={sort} onChange={(e) => setSort(e.target.value)}><option value="recent">Plus récents</option><option value="name">Nom A → Z</option></select><select className="fp-select fp-filter-select" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="all">Tous</option>{isClients ? <><option value="individual">Particuliers</option><option value="company">Entreprises</option></> : <><option value="product">Produits</option><option value="service">Services</option></>}</select></div>
      {filtered.length === 0 ? (
        <div className="fp-empty">
          <div className="fp-empty-icon">{isClients ? <UserRound size={26} /> : <Package size={26} />}</div>
          <h2 className="fp-empty-title">{list.length ? 'Aucun résultat' : isClients ? 'Aucun client pour le moment' : 'Votre catalogue est vide'}</h2>
          <p className="fp-empty-desc">{list.length ? 'Essayez de modifier votre recherche ou votre filtre.' : isClients ? 'Ajoutez votre premier client pour commencer votre répertoire.' : 'Ajoutez votre premier produit ou service pour constituer votre catalogue.'}</p>
          {!list.length && canAdd && <Button onClick={openNew}><Plus size={16} /> Ajouter {isClients ? 'un client' : 'un article'}</Button>}
        </div>
      ) : (
        <div className="fp-table-wrap">
          <table className="fp-data-table">
            <thead><tr>{isClients ? <><th>Client</th><th>Coordonnées</th><th>ICE / IF</th><th>Type</th></> : <><th>Référence</th><th>Désignation</th><th>Catégorie</th><th>Prix de vente HT</th><th>TVA</th><th>Statut</th></>}<th className="fp-actions-head">Actions</th></tr></thead>
            <tbody>
              {filtered.map((raw) => {
                const item = raw as Client & Article;
                return (
                  <tr key={item.id}>
                    {isClients ? (
                      <>
                        <td><div className="fp-primary-cell">{item.name}</div>{item.company_name && <div className="fp-secondary-cell">{item.company_name}</div>}</td>
                        <td>{item.phone || '—'}<div className="fp-secondary-cell">{item.email || item.city || ''}</div></td>
                        <td>{item.ice || '—'}<div className="fp-secondary-cell">IF : {item.if_number || '—'}</div></td>
                        <td><Badge tone="neutral">{item.client_type === 'company' ? 'Entreprise' : 'Particulier'}</Badge></td>
                      </>
                    ) : (
                      <>
                        <td className="tabular-nums">{item.reference || '—'}</td>
                        <td><div className="fp-primary-cell">{item.designation}</div><div className="fp-secondary-cell">{item.unit || 'unité'}</div></td>
                        <td>{item.category || '—'}</td>
                        <td className="tabular-nums">{money(item.selling_price_ht)}</td>
                        <td>{item.vat_rate}%</td>
                        <td><Badge tone={item.is_active ? 'success' : 'neutral'}>{item.is_active ? 'Actif' : 'Inactif'}</Badge></td>
                      </>
                    )}
                    <td><div className="fp-row-actions">{canAdd && <button title="Modifier" onClick={() => openEdit(raw)}><Edit3 size={16} /></button>}{!vendor && <button title="Supprimer" onClick={() => remove(item.id)}><Trash2 size={16} /></button>}</div></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <div className="fp-table-footer">{filtered.length} {isClients ? 'client(s)' : 'article(s)'} affiché(s)</div>
    </Card>
    {modal && <div className="fp-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setModal(false); }}><section className="fp-modal" role="dialog" aria-modal="true" aria-labelledby="entity-modal-title"><header className="fp-modal-header"><div><h2 id="entity-modal-title">{editing ? 'Modifier' : 'Ajouter'} {isClients ? 'un client' : 'un article'}</h2><p>Les champs marqués * sont obligatoires.</p></div><button className="fp-icon-button" onClick={() => setModal(false)} aria-label="Fermer"><X size={19}/></button></header><form onSubmit={save}><div className="fp-modal-content">{isClients ? <div className="fp-form-grid">
      <label className="fp-field"><span className="fp-label">Type de client</span><select className="fp-select" value={clientForm.client_type} onChange={(e) => setClientForm({...clientForm, client_type: e.target.value as Client['client_type']})}><option value="individual">Particulier</option><option value="company">Entreprise</option></select></label>
      <label className="fp-field"><span className="fp-label">Nom / raison sociale *</span><input className="fp-input" required value={clientForm.name} onChange={(e) => setClientForm({...clientForm, name: e.target.value})} placeholder="Nom du client"/></label>
      <label className="fp-field"><span className="fp-label">Nom de l'entreprise</span><input className="fp-input" value={clientForm.company_name} onChange={(e) => setClientForm({...clientForm, company_name: e.target.value})}/></label>
      <label className="fp-field"><span className="fp-label">Téléphone</span><input className="fp-input" value={clientForm.phone} onChange={(e) => setClientForm({...clientForm, phone: e.target.value})}/></label>
      <label className="fp-field"><span className="fp-label">Email</span><input className="fp-input" type="email" value={clientForm.email} onChange={(e) => setClientForm({...clientForm, email: e.target.value})}/></label>
      <label className="fp-field"><span className="fp-label">ICE</span><input className="fp-input" value={clientForm.ice} onChange={(e) => setClientForm({...clientForm, ice: e.target.value})}/></label>
      <label className="fp-field"><span className="fp-label">Identifiant fiscal (IF)</span><input className="fp-input" value={clientForm.if_number} onChange={(e) => setClientForm({...clientForm, if_number: e.target.value})}/></label>
      <label className="fp-field"><span className="fp-label">Registre de commerce (RC)</span><input className="fp-input" value={clientForm.rc_number} onChange={(e) => setClientForm({...clientForm, rc_number: e.target.value})}/></label>
      <label className="fp-field"><span className="fp-label">Ville</span><input className="fp-input" value={clientForm.city} onChange={(e) => setClientForm({...clientForm, city: e.target.value})}/></label>
      <label className="fp-field"><span className="fp-label">Pays</span><input className="fp-input" value={clientForm.country} onChange={(e) => setClientForm({...clientForm, country: e.target.value})}/></label>
      <label className="fp-field"><span className="fp-label">Identifiant fiscal (autre)</span><input className="fp-input" value={clientForm.tax_identifier} onChange={(e) => setClientForm({...clientForm, tax_identifier: e.target.value})}/></label>
      <label className="fp-field is-full"><span className="fp-label">Adresse</span><input className="fp-input" value={clientForm.address} onChange={(e) => setClientForm({...clientForm, address: e.target.value})}/></label>
      <label className="fp-field is-full"><span className="fp-label">Notes</span><textarea className="fp-textarea" value={clientForm.notes} onChange={(e) => setClientForm({...clientForm, notes: e.target.value})}/></label>
      </div> : <div className="fp-form-grid">
      <label className="fp-field"><span className="fp-label">Référence</span><input className="fp-input" value={articleForm.reference} onChange={(e) => setArticleForm({...articleForm, reference: e.target.value})} placeholder="ART-001"/></label>
      <label className="fp-field"><span className="fp-label">Type</span><select className="fp-select" value={articleForm.article_type} onChange={(e) => setArticleForm({...articleForm, article_type: e.target.value as Article['article_type']})}><option value="product">Produit</option><option value="service">Service</option></select></label>
      <label className="fp-field is-full"><span className="fp-label">Désignation *</span><input className="fp-input" required value={articleForm.designation} onChange={(e) => setArticleForm({...articleForm, designation: e.target.value})} placeholder="Nom du produit ou service"/></label>
      <label className="fp-field"><span className="fp-label">Catégorie</span><input className="fp-input" value={articleForm.category} onChange={(e) => setArticleForm({...articleForm, category: e.target.value})}/></label>
      <label className="fp-field"><span className="fp-label">Unité</span><select className="fp-select" value={articleForm.unit} onChange={(e) => setArticleForm({...articleForm, unit: e.target.value})}>{['unité','pièce','kg','g','litre','mètre','heure','jour','forfait','carton'].map(v => <option key={v}>{v}</option>)}</select></label>
      <label className="fp-field"><span className="fp-label">Prix d'achat</span><input className="fp-input" type="number" min="0" step="0.01" value={articleForm.purchase_price} onChange={(e) => setArticleForm({...articleForm, purchase_price: e.target.value === '' ? '' : Number(e.target.value)})}/></label>
      <label className="fp-field"><span className="fp-label">Prix de vente HT</span><input className="fp-input" type="number" min="0" step="0.01" value={articleForm.selling_price_ht} onChange={(e) => setArticleForm({...articleForm, selling_price_ht: e.target.value === '' ? '' : Number(e.target.value)})}/></label>
      <label className="fp-field"><span className="fp-label">TVA</span><select className="fp-select" value={articleForm.vat_rate} onChange={(e) => setArticleForm({...articleForm, vat_rate: Number(e.target.value)})}>{[0,7,10,14,20].map(v => <option key={v} value={v}>{v}%</option>)}</select></label>
      <label className="fp-field"><span className="fp-label">Statut</span><select className="fp-select" value={articleForm.is_active ? 'yes' : 'no'} onChange={(e) => setArticleForm({...articleForm, is_active: e.target.value === 'yes'})}><option value="yes">Actif</option><option value="no">Inactif</option></select></label>
      <label className="fp-field is-full"><span className="fp-label">Description</span><textarea className="fp-textarea" value={articleForm.description} onChange={(e) => setArticleForm({...articleForm, description: e.target.value})}/></label>
      </div>}</div><footer className="fp-modal-footer"><Button variant="secondary" onClick={() => setModal(false)}>Annuler</Button><Button type="submit">{editing ? 'Enregistrer' : 'Ajouter'}</Button></footer></form></section></div>}
  </div>;
}
