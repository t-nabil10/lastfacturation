import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { getSupabaseClient } from '../services/supabase/supabaseClient';
export function NotificationBadge() {
  const [count, setCount] = useState(0);
  const { pathname } = useLocation();
  useEffect(() => {
    const load = () => void getSupabaseClient()!.from('seller_notifications').select('id', { count: 'exact', head: true }).is('read_at', null).then((r) => setCount(r.count ?? 0));
    load(); const timer = setInterval(load, 30000); return () => clearInterval(timer);
  }, [pathname]);
  return <Link to="/" aria-label={`${count} notifications non lues`}><Bell size={18}/> {count || ''}</Link>;
}
