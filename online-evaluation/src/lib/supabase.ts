import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Supabase Storage est facultatif : sans ces variables, les CV et avatars restent stockes en base
// (PostgreSQL / Neon), ce qui fonctionne aussi sur Vercel. Les clients sont crees a la demande pour
// qu'un import de ce module ne plante pas quand Supabase n'est pas configure.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

export const SUPABASE_BUCKET = process.env.SUPABASE_BUCKET || 'uploads';

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && (supabaseServiceRoleKey || supabaseAnonKey));
}

let publicClient: SupabaseClient | null = null;
let adminClient: SupabaseClient | null = null;

// Client public (lecture des URL publiques)
export function getSupabase(): SupabaseClient {
  if (!isSupabaseConfigured()) throw new Error('Supabase is not configured');
  publicClient ??= createClient(supabaseUrl, supabaseAnonKey || supabaseServiceRoleKey);
  return publicClient;
}

// Client admin (contourne les RLS pour les envois/suppressions cote serveur)
export function getSupabaseAdmin(): SupabaseClient {
  if (!isSupabaseConfigured()) throw new Error('Supabase is not configured');
  adminClient ??= supabaseServiceRoleKey
    ? createClient(supabaseUrl, supabaseServiceRoleKey, { auth: { persistSession: false } })
    : getSupabase();
  return adminClient;
}
