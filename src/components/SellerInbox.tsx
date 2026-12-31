import { useEffect, useState } from 'react';
import { Button, Card } from './ui/primitives';
import { getSupabaseClient } from '../services/supabase/supabaseClient';
export function SellerInbox() {
  const db = getSupabaseClient()!;
  const [items, setItems] = useState<{ id: number; message: string; read_at: string | null; created_at: string }[]>([]);
  const load = () => db.from('seller_notifications').select('*').order('created_at', { ascending: false }).limit(50).then(({ data }) => setItems(data ?? []));
  useEffect(() => { void load(); }, []);
  return <Card><h2>Notifications ({items.filter((n) => !n.read_at).length} non lues)</h2>{items.map((n) => <p key={n.id}>{n.read_at ? '' : '● '}{n.created_at.slice(0, 10)} · {n.message} {!n.read_at && <Button variant="secondary" onClick={async () => { await db.from('seller_notifications').update({ read_at: new Date().toISOString() }).eq('id', n.id); void load(); }}>Lu</Button>}</p>)}</Card>;
}
