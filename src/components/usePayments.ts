import { useEffect, useState } from 'react';
import { getSupabaseClient } from '../services/supabase/supabaseClient';
import { useToast } from '../app/providers/ToastProvider';

export type SellerPayment = { id: string; seller_id: string; document_id: string; amount: number; paid_on: string; method: string; reference: string; status: string };

export function usePayments() {
  const db = getSupabaseClient()!;
  const { notify } = useToast();
  const [list, setList] = useState<SellerPayment[]>([]);
  const reload = async () => {
    const { data, error } = await db.from('seller_payments').select('*').order('created_at', { ascending: false });
    if (error) notify(`Encaissements : ${error.message}`, 'warning'); else setList(data as SellerPayment[]);
  };
  useEffect(() => { void reload(); }, []);
  return { db, notify, list, reload };
}
