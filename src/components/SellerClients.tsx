import { useEffect, useState } from 'react';
import { useToast } from '../app/providers/ToastProvider';
import { getSupabaseClient } from '../services/supabase/supabaseClient';
export function SellerClients({ sellerId }: { sellerId: string }) {
  const db = getSupabaseClient()!;
  const { notify } = useToast();
  const [list, setList] = useState<{ id: string; name: string; company_name: string | null; seller_id: string | null }[]>([]);
  const load = () => db.from('clients').select('id,name,company_name,seller_id').order('name').then(({ data }) => setList(data ?? []));
  useEffect(() => { void load(); }, [sellerId]);
  return <details><summary>Clients affectés ({list.filter((x) => x.seller_id === sellerId).length})</summary>{list.map((x) => <label key={x.id} style={{ display: 'block' }}>
    <input type="checkbox" checked={x.seller_id === sellerId} onChange={async (e) => { const { error } = await db.from('clients').update({ seller_id: e.target.checked ? sellerId : null }).eq('id', x.id); if (error) notify(error.message, 'warning'); void load(); }}/> {x.company_name || x.name}</label>)}</details>;
}
