import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useAuth } from '../app/providers/AuthProvider';
import { getSupabaseClient } from '../services/supabase/supabaseClient';

type Note = { id: string; text: string; date: string; unread: boolean };

/** Admin : demandes en attente. Vendeur : messages reçus. Actualisé toutes les 20 s. */
export function Notifications() {
  const { session } = useAuth();
  const go = useNavigate();
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState<Note[]>([]);
  const [error, setError] = useState('');
  const db = session?.mode === 'authorized' ? getSupabaseClient() : null;
  const vendor = session?.role === 'vendor';

  const seen = (): string[] => { try { return JSON.parse(localStorage.getItem('fp_v2_seen_orders') || '[]'); } catch { return []; } };

  const load = async () => {
    if (!db) return;
    const r = vendor
      ? await db.from('seller_notifications').select('*').order('created_at', { ascending: false }).limit(20)
      : await db.from('seller_orders').select('*').eq('status', 'en attente').order('created_at', { ascending: false });
    const pay = vendor ? null : await db.from('seller_payments').select('*').eq('status', 'en attente');
    setError(r.error?.message ?? '');
    setNotes((r.data ?? []).map((n) => ({ id: String(n.id), text: vendor ? n.message : `Nouvelle demande : ${n.client_name}`, date: String(n.created_at).slice(0, 10), unread: vendor ? !n.read_at : !seen().includes(String(n.id)) })).concat((pay?.data ?? []).map((p) => ({ id: String(p.id), text: `Encaissement à valider : ${p.amount} DH`, date: String(p.created_at).slice(0, 10), unread: !seen().includes(String(p.id)) }))));
  };
  useEffect(() => { void load(); const t = setInterval(() => void load(), 20000); return () => clearInterval(t); }, [db, vendor]);
  const count = notes.filter((n) => n.unread).length;
  // Le compteur repart à zéro dès que la liste est ouverte.
  const toggle = async () => {
    if (open) return setOpen(false);
    setOpen(true);
    if (!db) return;
    if (vendor) {
      const { error: e } = await db.from('seller_notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);
      if (e) return setError(e.message);
      await load();
    } else {
      localStorage.setItem('fp_v2_seen_orders', JSON.stringify(notes.map((n) => n.id)));
      setNotes(notes.map((n) => ({ ...n, unread: false })));
    }
  };

  return <div className="fp-dropdown-anchor">
    <button type="button" className="fp-icon-btn" aria-label={`Notifications (${count})`} aria-expanded={open} onClick={() => void toggle()}>
      <Bell size={18} strokeWidth={1.9} />
      {count > 0 && <span style={{ position: 'absolute', top: -2, right: -2, minWidth: 17, borderRadius: 9, background: '#dc2626', color: '#fff', fontSize: 11, lineHeight: '17px' }}>{count}</span>}
    </button>
    {open && <div className="fp-dropdown-panel" style={{ width: 'min(300px, 85vw)', maxHeight: 360, overflowY: 'auto' }}>
      <div className="fp-dropdown-header"><strong>Notifications</strong></div>
      {error ? <p style={{ padding: 12 }}>Erreur : {error}</p> : !notes.length ? <p style={{ padding: 12 }}>Aucune notification.</p> :
        notes.map((n) => <button type="button" key={n.id} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '10px 12px', border: 0, background: 'none', color: 'inherit', fontWeight: n.unread ? 700 : 400 }} onClick={() => { setOpen(false); go(vendor ? '/' : '/demandes'); }}>{n.text}<br /><small>{n.date}</small></button>)}
    </div>}
  </div>;
}
