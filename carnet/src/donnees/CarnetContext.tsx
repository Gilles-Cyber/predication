/** L'état du carnet et sa synchronisation avec Supabase.
 *
 *  Principe : l'écran se met à jour tout de suite, l'envoi vers le serveur
 *  suit. Si le réseau manque, l'écriture attend dans une file et part à la
 *  reconnexion. Rien de ce qui est noté n'est perdu entre-temps. */

import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ReactNode,
} from 'react'
import { client } from '../lib/supabase'
import type {
  Carnet, EcritureEnAttente, NomTable, Personne, Profil, Rapport, Sortie, Visite,
} from '../lib/types'
import { CARNET_VIDE } from '../lib/types'
import {
  ecrireMiroir, empiler, lireFile, lireMiroir, retirer, retirerVisitesDe,
} from './horsLigne'
import { useToast } from '../composants/Toast'

/** Une écriture qui a attendu plus longtemps que ça avant de partir : on l'a
 *  gardée au chaud faute de réseau, et l'utilisateur mérite de le savoir. */
const ATTENTE_NOTABLE_MS = 15_000

type Etat = 'chargement' | 'pret'

type ValeurContexte = {
  carnet: Carnet
  etat: Etat
  enLigne: boolean
  enAttente: number
  erreur: string | null
  majProfil: (patch: Partial<Profil>) => Promise<void>
  enregistrerSortie: (s: Omit<Sortie, 'user_id'>) => Promise<void>
  supprimerSortie: (id: string) => Promise<void>
  enregistrerPersonne: (p: Omit<Personne, 'user_id'>) => Promise<void>
  supprimerPersonne: (id: string) => Promise<void>
  enregistrerVisite: (v: Omit<Visite, 'user_id'>) => Promise<void>
  supprimerVisite: (id: string) => Promise<void>
  enregistrerRapport: (mois: string, patch: Partial<Rapport>) => Promise<void>
  rafraichir: () => Promise<void>
  nouvelId: () => string
}

const Contexte = createContext<ValeurContexte | null>(null)

export function useCarnet(): ValeurContexte {
  const v = useContext(Contexte)
  if (!v) throw new Error('useCarnet doit être utilisé dans <CarnetProvider>.')
  return v
}

export const nouvelId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 10)}`

export function CarnetProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [carnet, setCarnet] = useState<Carnet>(() => lireMiroir(userId))
  // Un carnet déjà gardé sur l'appareil s'affiche sans attendre le serveur.
  const [etat, setEtat] = useState<Etat>(() => (lireMiroir(userId).profil ? 'pret' : 'chargement'))
  const [enLigne, setEnLigne] = useState(() => navigator.onLine)
  const [enAttente, setEnAttente] = useState(() => lireFile(userId).length)
  const [erreur, setErreur] = useState<string | null>(null)
  const toast = useToast()
  const videEnCours = useRef(false)
  const relancer = useRef(false)
  const ecrituresLocales = useRef(0)

  /* ---------------- État local + miroir ---------------- */
  const appliquer = useCallback(
    (transforme: (c: Carnet) => Carnet) => {
      setCarnet((actuel) => {
        const suivant = transforme(actuel)
        ecrireMiroir(userId, suivant)
        return suivant
      })
    },
    [userId],
  )

  /* ---------------- Envoi vers Supabase ---------------- */
  /** Envoie la file dans l'ordre. Une coupure arrête tout (envoyer la suite
   *  sans le début casserait les liens fiche → visite) ; un refus du serveur
   *  abandonne seulement l'écriture fautive. Ce qui est noté pendant l'envoi
   *  est repris par un nouveau tour plutôt que perdu. */
  const viderLaFile = useCallback(async () => {
    if (videEnCours.current) { relancer.current = true; return }
    videEnCours.current = true

    let envoyees = 0
    let attenduesLongtemps = 0
    let refusees = 0
    let coupure = false
    try {
      do {
        relancer.current = false
        for (const e of lireFile(userId)) {
          try {
            await executer(e)
            envoyees++
            if (Date.now() - e.horodatage > ATTENTE_NOTABLE_MS) attenduesLongtemps++
          } catch (err) {
            if (estErreurReseau(err)) { coupure = true; break }
            console.error('Écriture refusée par le serveur, abandonnée.', e, err)
            setErreur(messageErreur(err))
            refusees++
          }
          setEnAttente(retirer(userId, e).length)
        }
      } while (relancer.current)
    } finally {
      videEnCours.current = false
      setEnAttente(lireFile(userId).length)
    }

    if (envoyees > 0 && !coupure && refusees === 0) setErreur(null)
    if (attenduesLongtemps > 0 && !coupure && lireFile(userId).length === 0) {
      toast(`Connexion revenue : ${envoyees} modification${envoyees > 1 ? 's' : ''} envoyée${envoyees > 1 ? 's' : ''}.`)
    }
  }, [userId, toast])

  /** D'abord sur l'appareil, ensuite vers le serveur : même si l'application
   *  se ferme ou que le réseau coupe en plein envoi, la modification est déjà
   *  à l'abri dans la file. L'écran n'attend pas le serveur. */
  const pousser = useCallback(
    async (table: NomTable, operation: 'upsert' | 'delete', ligne: Record<string, unknown>) => {
      const ecriture: EcritureEnAttente = {
        cle: `${table}:${ligne.id}`,
        table,
        operation,
        ligne,
        horodatage: Date.now(),
      }
      ecrituresLocales.current++
      setEnAttente(empiler(userId, ecriture).length)
      void viderLaFile()
    },
    [userId, viderLaFile],
  )

  /* ---------------- Lecture initiale ---------------- */
  const rafraichir = useCallback(async () => {
    const ecrituresAvant = ecrituresLocales.current
    try {
      const sb = client()
      const [profils, sorties, personnes, visites, rapports] = await Promise.all([
        sb.from('profils').select('*').eq('id', userId).maybeSingle(),
        sb.from('sorties').select('*').order('date', { ascending: false }),
        sb.from('personnes').select('*'),
        sb.from('visites').select('*').order('date', { ascending: false }),
        sb.from('rapports').select('*'),
      ])
      const premiere = [profils, sorties, personnes, visites, rapports].find((r) => r.error)
      if (premiere?.error) throw premiere.error

      const frais: Carnet = {
        profil: (profils.data as Profil) ?? null,
        sorties: (sorties.data as Sortie[]) ?? [],
        personnes: (personnes.data as Personne[]) ?? [],
        visites: (visites.data as Visite[]) ?? [],
        rapports: (rapports.data as Rapport[]) ?? [],
      }
      // Les heures arrivent en « HH:MM:SS » : on les ramène au format saisi.
      frais.sorties = frais.sorties.map((s) => ({
        ...s,
        heure_debut: s.heure_debut.slice(0, 5),
        heure_fin: s.heure_fin.slice(0, 5),
      }))
      frais.visites = frais.visites.map((v) => ({
        ...v,
        prochaine_heure: v.prochaine_heure ? v.prochaine_heure.slice(0, 5) : null,
      }))

      setEnLigne(true)
      // Une modification notée pendant cette lecture n'y figure pas : recouvrir
      // l'écran avec cette photo plus ancienne la ferait disparaître.
      if (ecrituresLocales.current === ecrituresAvant) {
        const aJour = reappliquer(frais, lireFile(userId))
        setCarnet(aJour)
        ecrireMiroir(userId, aJour)
        setErreur(null)
      }
    } catch (err) {
      if (estErreurReseau(err)) {
        setEnLigne(false)          // On garde ce que le miroir contient.
      } else {
        setErreur(messageErreur(err))
      }
    } finally {
      setEtat('pret')
    }
  }, [userId])

  useEffect(() => {
    void (async () => {
      await viderLaFile()
      await rafraichir()
    })()
  }, [rafraichir, viderLaFile])

  /* Le navigateur ne signale pas toujours le retour du réseau (couverture
     faible, portail Wi-Fi, serveur qui répond mal) : tant qu'il reste des
     modifications en attente, on retente de temps en temps. */
  useEffect(() => {
    const id = window.setInterval(() => {
      if (lireFile(userId).length > 0) void viderLaFile().then(rafraichir)
    }, 20_000)
    return () => window.clearInterval(id)
  }, [userId, rafraichir, viderLaFile])

  /* Reprise dès que le réseau revient, et au retour sur l'application. */
  useEffect(() => {
    const revenu = () => {
      setEnLigne(true)
      void viderLaFile().then(rafraichir)
    }
    const parti = () => setEnLigne(false)
    const reprise = () => { if (!document.hidden && navigator.onLine) revenu() }

    window.addEventListener('online', revenu)
    window.addEventListener('offline', parti)
    document.addEventListener('visibilitychange', reprise)
    return () => {
      window.removeEventListener('online', revenu)
      window.removeEventListener('offline', parti)
      document.removeEventListener('visibilitychange', reprise)
    }
  }, [rafraichir, viderLaFile])

  /* ---------------- Les actions du carnet ---------------- */

  const majProfil = useCallback(
    async (patch: Partial<Profil>) => {
      appliquer((c) => ({
        ...c,
        profil: { ...(c.profil ?? profilVierge(userId)), ...patch },
      }))
      await pousser('profils', 'upsert', { ...(carnet.profil ?? profilVierge(userId)), ...patch, id: userId })
    },
    [appliquer, carnet.profil, pousser, userId],
  )

  const enregistrerSortie = useCallback(
    async (s: Omit<Sortie, 'user_id'>) => {
      const ligne: Sortie = { ...s, user_id: userId }
      appliquer((c) => ({ ...c, sorties: remplacer(c.sorties, ligne) }))
      await pousser('sorties', 'upsert', ligne)
    },
    [appliquer, pousser, userId],
  )

  const supprimerSortie = useCallback(
    async (id: string) => {
      appliquer((c) => ({ ...c, sorties: c.sorties.filter((s) => s.id !== id) }))
      await pousser('sorties', 'delete', { id })
    },
    [appliquer, pousser],
  )

  const enregistrerPersonne = useCallback(
    async (p: Omit<Personne, 'user_id'>) => {
      const ligne: Personne = { ...p, user_id: userId }
      appliquer((c) => ({ ...c, personnes: remplacer(c.personnes, ligne) }))
      await pousser('personnes', 'upsert', ligne)
    },
    [appliquer, pousser, userId],
  )

  const supprimerPersonne = useCallback(
    async (id: string) => {
      appliquer((c) => ({
        ...c,
        personnes: c.personnes.filter((p) => p.id !== id),
        visites: c.visites.filter((v) => v.personne_id !== id),
      }))
      // La base supprime les visites en cascade.
      setEnAttente(retirerVisitesDe(userId, id).length)
      await pousser('personnes', 'delete', { id })
    },
    [appliquer, pousser, userId],
  )

  const enregistrerVisite = useCallback(
    async (v: Omit<Visite, 'user_id'>) => {
      const ligne: Visite = { ...v, user_id: userId }
      appliquer((c) => ({ ...c, visites: remplacer(c.visites, ligne) }))
      await pousser('visites', 'upsert', ligne)
    },
    [appliquer, pousser, userId],
  )

  const supprimerVisite = useCallback(
    async (id: string) => {
      appliquer((c) => ({ ...c, visites: c.visites.filter((v) => v.id !== id) }))
      await pousser('visites', 'delete', { id })
    },
    [appliquer, pousser],
  )

  const enregistrerRapport = useCallback(
    async (mois: string, patch: Partial<Rapport>) => {
      const existant = carnet.rapports.find((r) => r.mois === mois)
      const ligne: Rapport = {
        id: existant?.id ?? nouvelId(),
        user_id: userId,
        mois,
        heures: existant?.heures ?? null,
        cours: existant?.cours ?? null,
        remarques: existant?.remarques ?? '',
        envoye: existant?.envoye ?? false,
        envoye_le: existant?.envoye_le ?? null,
        ...patch,
      }
      appliquer((c) => ({ ...c, rapports: remplacer(c.rapports, ligne) }))
      await pousser('rapports', 'upsert', ligne)
    },
    [appliquer, carnet.rapports, pousser, userId],
  )

  const valeur = useMemo<ValeurContexte>(
    () => ({
      carnet, etat, enLigne, enAttente, erreur,
      majProfil,
      enregistrerSortie, supprimerSortie,
      enregistrerPersonne, supprimerPersonne,
      enregistrerVisite, supprimerVisite,
      enregistrerRapport,
      rafraichir,
      nouvelId,
    }),
    [
      carnet, etat, enLigne, enAttente, erreur, majProfil,
      enregistrerSortie, supprimerSortie, enregistrerPersonne, supprimerPersonne,
      enregistrerVisite, supprimerVisite, enregistrerRapport, rafraichir,
    ],
  )

  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>
}

/* ===================== Fonctions internes ===================== */

function profilVierge(id: string): Profil {
  return {
    id,
    nom: '',
    whatsapp: '',
    service: 'proclamateur',
    objectif_heures: null,
    theme: 'auto',
    chrono_debut: null,
    is_admin: false,
  }
}

/** Remet par-dessus l'état du serveur ce qui n'y est pas encore arrivé,
 *  pour que l'écran montre toujours le carnet tel que l'utilisateur l'a laissé. */
function reappliquer(base: Carnet, file: EcritureEnAttente[]): Carnet {
  let c = base
  for (const e of file) {
    const suppression = e.operation === 'delete'
    const id = e.ligne.id as string
    switch (e.table) {
      case 'profils':
        if (!suppression) c = { ...c, profil: e.ligne as unknown as Profil }
        break
      case 'sorties':
        c = { ...c, sorties: suppression ? c.sorties.filter((x) => x.id !== id) : remplacer(c.sorties, e.ligne as unknown as Sortie) }
        break
      case 'personnes':
        c = {
          ...c,
          personnes: suppression ? c.personnes.filter((x) => x.id !== id) : remplacer(c.personnes, e.ligne as unknown as Personne),
          visites: suppression ? c.visites.filter((v) => v.personne_id !== id) : c.visites,
        }
        break
      case 'visites':
        c = { ...c, visites: suppression ? c.visites.filter((x) => x.id !== id) : remplacer(c.visites, e.ligne as unknown as Visite) }
        break
      case 'rapports':
        c = { ...c, rapports: suppression ? c.rapports.filter((x) => x.id !== id) : remplacer(c.rapports, e.ligne as unknown as Rapport) }
        break
    }
  }
  return c
}

function remplacer<T extends { id: string }>(liste: T[], ligne: T): T[] {
  const i = liste.findIndex((x) => x.id === ligne.id)
  if (i === -1) return [ligne, ...liste]
  const copie = liste.slice()
  copie[i] = ligne
  return copie
}

async function executer(e: EcritureEnAttente): Promise<void> {
  const sb = client()
  if (e.operation === 'delete') {
    const { error } = await sb.from(e.table).delete().eq('id', e.ligne.id as string)
    if (error) throw error
    return
  }
  const options = e.table === 'rapports' ? { onConflict: 'user_id,mois' } : undefined
  const { error } = await sb.from(e.table).upsert(e.ligne, options)
  if (error) throw error
}

/** Distingue « le réseau manque » (on réessaiera) de « le serveur refuse »
 *  (inutile d'insister). */
function estErreurReseau(err: unknown): boolean {
  if (!navigator.onLine) return true
  if (err instanceof TypeError) return true // fetch a échoué
  const message = (err as { message?: string })?.message?.toLowerCase() ?? ''
  return (
    message.includes('failed to fetch') ||
    message.includes('networkerror') ||
    message.includes('load failed') ||
    message.includes('timeout')
  )
}

function messageErreur(err: unknown): string {
  const brut = (err as { message?: string })?.message ?? String(err)
  if (brut.includes('chrono_pause')) {
    return 'La pause du chrono n’est pas encore activée sur la base (voir supabase/005_chrono_pause.sql).'
  }
  if (brut.includes('row-level security')) {
    return "Cette donnée ne vous appartient pas : enregistrement refusé."
  }
  if (brut.includes('duplicate key')) {
    return 'Cette entrée existe déjà.'
  }
  return brut
}

export { CARNET_VIDE }
