import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/database.types'

/**
 * Cliente único do Supabase.
 * URL e chave "publishable" são públicas por natureza: a segurança fica no
 * banco (RLS). Valores em .env.development (local) e .env.production (nuvem).
 */
const url = import.meta.env.VITE_SUPABASE_URL
const chave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !chave) {
  throw new Error('Configure VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY (veja o README).')
}

export const supabase = createClient<Database>(url, chave, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'gf:sessao' },
})
