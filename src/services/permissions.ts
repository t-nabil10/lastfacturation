import { useEffect, useState } from 'react';
import { useAuth } from '../app/providers/AuthProvider';
import { getSupabaseClient } from './supabase/supabaseClient';
/** Affichage seulement : la base reste seule juge des autorisations. */
export function useCan() {
  const { session } = useAuth();
  const vendor = session?.mode === 'authorized' && session.role === 'vendor';
  const [perms, setPerms] = useState<Record<string, boolean>>({});
  useEffect(() => { if (vendor) void getSupabaseClient()!.from('seller_permissions').select('perms').maybeSingle().then(({ data }) => setPerms(data?.perms ?? {})); }, [vendor]);
  return { vendor, can: (p: string) => !vendor || !!perms[p] };
}
