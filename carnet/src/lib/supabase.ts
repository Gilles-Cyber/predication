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

/** L'identité que Supabase garde dans le navigateur. Le jeton d'accès expire
 *  au bout d'une heure et ne se renouvelle qu'avec du réseau : sans ça, un
 *  carnet ouvert hors connexion demanderait de se reconnecter — impossible,
 *  justement. Sert uniquement à ouvrir le carnet local ; dès que le réseau
 *  revient, Supabase renouvelle la vraie session tout seul. */
export function sessionLocale(): { id: string; email: string } | null {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const cle = localStorage.key(i)
      if (!cle || !/^sb-.+-auth-token$/.test(cle)) continue
      const user = JSON.parse(localStorage.getItem(cle) ?? 'null')?.user
      if (user?.id) return { id: String(user.id), email: String(user.email ?? '') }
    }
  } catch {
    /* stockage inaccessible */
  }
  return null
}

/** Le client, ou une erreur claire si la configuration manque. */
export function client(): SupabaseClient {
  if (!supabase) throw new Error('Supabase n’est pas configuré (voir .env.local).')
  return supabase
}
