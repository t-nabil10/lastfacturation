import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import { env } from '../../config/env';

/**
 * Supabase client initialized ONLY with public anon credentials from environment variables.
 *
 * PRIVACY BOUNDARY:
 * FacturationPro does NOT store customer data, invoices, products, or business
 * transactions in Supabase by default. This client is reserved exclusively for
 * future explicitly authorized backend operations (e.g. device validation).
 */
let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!env.isSupabaseConfigured || !env.supabaseUrl || !env.supabaseAnonKey) {
    return null;
  }

  if (!cachedClient) {
    cachedClient = createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }

  return cachedClient;
}
