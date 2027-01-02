import { useEffect, useState } from 'react';
import { useToast } from '../app/providers/ToastProvider';
import { getSupabaseClient } from '../services/supabase/supabaseClient';

/** Attribution des articles : à un vendeur donné, ou au vendeur choisi dans la liste. */
export function SellerArticles({ sellerId }: { sellerId?: string }) {
  const { notify } = useToast();
  const [chosen, setChosen] = useState('');
  const [sellers, setSellers] = useState<{ user_id: string; full_name: string }[]>([]);
  const [articles, setArticles] = useState<{ id: string; designation: string }[]>([]);
  const [mine, setMine] = useState<string[]>([]);
  const db = getSupabaseClient();
  const id = sellerId ?? chosen;
  const load = async () => {
    if (!db) return;
    const [s, a, m] = await Promise.all([db.from('sellers').select('user_id, full_name'), db.from('articles').select('id, designation'), db.from('seller_articles_map').select('article_id').eq('seller_id', id || '00000000-0000-0000-0000-000000000000')]);
    if (m.error) notify(m.error.message, 'warning');
    setSellers(s.data ?? []); setArticles(a.data ?? []); setMine((m.data ?? []).map((r) => String(r.article_id)));
  };
  useEffect(() => { void load(); }, [id]);
  const toggle = async (article: string, on: boolean) => {
    if (!db) return;
    const q = db.from('seller_articles_map');
    const { error } = on ? await q.insert({ seller_id: id, article_id: article }) : await q.delete().eq('seller_id', id).eq('article_id', article);
    if (error) notify(error.message, 'warning'); else void load();
  };
  return <div><h3>Attribuer des articles</h3>
    {!sellerId && <select className="fp-select" aria-label="Vendeur" value={chosen} onChange={(e) => setChosen(e.target.value)}><option value="">Choisir un vendeur…</option>{sellers.map((s) => <option key={s.user_id} value={s.user_id}>{s.full_name}</option>)}</select>}
    {id && (articles.length ? articles.map((a) => <label key={a.id} style={{ display: 'block', padding: 4 }}><input type="checkbox" checked={mine.includes(String(a.id))} onChange={(e) => void toggle(String(a.id), e.target.checked)} /> {a.designation}</label>) : <p>Aucun article dans le catalogue.</p>)}
  </div>;
}
