import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const cleAnonyme = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** Vrai tant que le fichier .env.local n'est pas renseigné :
 *  l'application affiche alors la marche à suivre au lieu d'un écran blanc. */
export const configurationManquante = !url || !cleAnonyme

export const supabase: SupabaseClient | null = configurationManquante
  ? null
  : createClient(url!, cleAnonyme!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })

/** Le client, ou une erreur claire si la configuration manque. */
export function client(): SupabaseClient {
  if (!supabase) throw new Error('Supabase n’est pas configuré (voir .env.local).')
  return supabase
}
