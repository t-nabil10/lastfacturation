import { useEffect, useState } from 'react';
import { useAuth } from '../app/providers/AuthProvider';
import { useToast } from '../app/providers/ToastProvider';
import { getSupabaseClient } from './supabase/supabaseClient';

export type Row = { id: string; [k: string]: string };
/** Liste persistée : navigateur en mode démo, table (id, data jsonb) en mode réel. */
export function useCollection(table: string) {
  const real = useAuth().session?.mode === 'authorized';
  const { notify } = useToast();
  const key = `fp_v2_${real ? '' : 'demo_'}${table}`;
  const [items, setItems] = useState<Row[]>(() => { try { return real ? [] : JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; } });
  useEffect(() => {
    if (!real) return;
    void getSupabaseClient()!.from(table).select('data').order('created_at', { ascending: false }).then(({ data, error }) => {
      if (error) notify(`Lecture impossible : ${error.message}`, 'warning'); else setItems(data.map((r) => r.data as Row));
    });
  }, [real, table]);
  const commit = (next: Row[]) => { if (!real) localStorage.setItem(key, JSON.stringify(next)); setItems(next); };
  const save = async (item: Row) => {
    if (real) { const { error } = await getSupabaseClient()!.from(table).upsert({ id: item.id, data: item }); if (error) { notify(`Enregistrement impossible : ${error.message}`, 'warning'); return false; } }
    commit(items.some((x) => x.id === item.id) ? items.map((x) => x.id === item.id ? item : x) : [item, ...items]); return true;
  };
  const remove = async (id: string) => {
    if (!window.confirm('Confirmer la suppression ?')) return;
    if (real) { const { error } = await getSupabaseClient()!.from(table).delete().eq('id', id); if (error) return notify(error.message, 'warning'); }
    commit(items.filter((x) => x.id !== id));
  };
  return { items, save, remove, real };
}
