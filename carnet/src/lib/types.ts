import type { ServiceId, StatutId } from './constantes'

/** Les lignes telles qu'elles existent en base (voir supabase/schema.sql). */

export type Profil = {
  id: string
  nom: string
  whatsapp: string
  service: ServiceId
  objectif_heures: number | null
  theme: 'auto' | 'clair' | 'sombre'
  chrono_debut: string | null
  /** Facultatifs : absents d'un profil lu avant la migration 005 ou gardé
   *  avant l'arrivée de la pause. Voir etatChrono() pour les lire. */
  chrono_pause_depuis?: string | null
  chrono_pause_secondes?: number
  is_admin: boolean
}

/** Une ligne renvoyée par lister_comptes() — jamais le contenu d'un carnet. */
export type CompteAdmin = {
  id: string
  email: string
  nom: string
  whatsapp: string
  cree_le: string
}

export type Sortie = {
  id: string
  user_id: string
  date: string           // AAAA-MM-JJ
  heure_debut: string    // HH:MM
  heure_fin: string      // HH:MM
  pause_minutes: number
  formes: string[]
  note: string
}

export type Personne = {
  id: string
  user_id: string
  nom: string
  adresse: string
  telephone: string
  statut: StatutId
  notes: string
}

export type Visite = {
  id: string
  user_id: string
  personne_id: string
  date: string
  minutes: number
  sujet: string
  publication: string
  question: string
  prochaine_visite: string | null
  prochaine_heure: string | null
  notes: string
}

export type Rapport = {
  id: string
  user_id: string
  mois: string           // AAAA-MM
  heures: number | null
  cours: number | null
  remarques: string
  envoye: boolean
  envoye_le: string | null
}

/** L'ensemble du carnet, tel que l'application le tient en mémoire
 *  et le met en cache pour le mode hors ligne. */
export type Carnet = {
  profil: Profil | null
  sorties: Sortie[]
  personnes: Personne[]
  visites: Visite[]
  rapports: Rapport[]
}

export const CARNET_VIDE: Carnet = {
  profil: null,
  sorties: [],
  personnes: [],
  visites: [],
  rapports: [],
}

export type NomTable = 'profils' | 'sorties' | 'personnes' | 'visites' | 'rapports'

/** Une ligne du tableau partagé « Compagnon » — volontairement visible
 *  de tous les comptes connectés, à la différence du reste du carnet. */
export type Disponibilite = {
  user_id: string
  nom: string
  whatsapp: string
  libre: boolean
  creneau: string
  maj_le: string
}

/** Une écriture en attente d'être poussée vers Supabase.
 *  Tout passe par un identifiant connu du client, donc rejouer
 *  une opération deux fois est sans conséquence. */
export type EcritureEnAttente = {
  cle: string
  table: NomTable
  operation: 'upsert' | 'delete'
  ligne: Record<string, unknown>
  horodatage: number
}
