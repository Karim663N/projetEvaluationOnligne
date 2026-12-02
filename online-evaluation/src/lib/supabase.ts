import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

// Client public (utilisable côté client ou serveur sans privilèges admin stricts)
export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Client admin (contourne les RLS pour les uploads/suppressions sécurisées côté serveur)
export const supabaseAdmin = supabaseServiceRoleKey 
  ? createClient(supabaseUrl, supabaseServiceRoleKey, { auth: { persistSession: false } })
  : supabase;

export const SUPABASE_BUCKET = process.env.SUPABASE_BUCKET || 'uploads';
