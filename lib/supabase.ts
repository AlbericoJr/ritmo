import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabaseClient = url && publicKey
  ? createClient<Database>(url, publicKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
    })
  : null;

export function getSupabase() {
  if (!supabaseClient) throw new Error('A sincronização com o Supabase está desativada neste ambiente.');
  return supabaseClient;
}
