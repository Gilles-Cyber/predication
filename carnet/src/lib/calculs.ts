/** Tous les calculs du carnet. Fonctions pures : elles prennent les
 *  données et rendent un résultat, sans toucher au réseau ni à l'écran. */

import { DELAI_RELANCE_JOURS, SERVICES } from './constantes'
import {
  anneeService, aujourdhui, hhmm, joursDecales, joursEntre, lundiDeLaSemaine, minutesEntre, moisCle,
} from './dates'
import type { Carnet, Personne, Profil, Sortie, Visite } from './types'

/** Où en est la sortie en cours. Le temps compté est celui que le chrono
 *  affiche : il s'arrête pendant une pause. `pauseTerminee` est le total des
 *  pauses déjà finies ; `pauseDepuis` la pause en cours, s'il y en a une. */
export type EtatChrono = {
  secondes: number
  enPause: boolean
  debut: Date
  pauseDepuis: Date | null
  pauseTerminee: number
}

export function etatChrono(profil: Profil | null, maintenant: number): EtatChrono | null {
  if (!profil?.chrono_debut) return null
  const debut = new Date(profil.chrono_debut)
  const pauseDepuis = profil.chrono_pause_depuis ? new Date(profil.chrono_pause_depuis) : null
  const pauseTerminee = profil.chrono_pause_secondes ?? 0
  // Pendant une pause, le temps se fige à l'instant où elle a commencé.
  const borne = pauseDepuis ? pauseDepuis.getTime() : maintenant
  const secondes = Math.max(0, Math.floor((borne - debut.getTime()) / 1000) - pauseTerminee)
  return { secondes, enPause: pauseDepuis !== null, debut, pauseDepuis, pauseTerminee }
}

/** Ce qu'il faut écrire au profil pour vider le chrono. Les colonnes de
 *  pause ne sont envoyées que si elles servent : tant qu'on n'a jamais mis
 *  en pause, l'écriture reste celle d'avant la migration 005. */
export function remiseAZeroChrono(profil: Profil | null): Partial<Profil> {
  const avecPause = Boolean(profil?.chrono_pause_depuis) || (profil?.chrono_pause_secondes ?? 0) > 0
  return avecPause
    ? { chrono_debut: null, chrono_pause_depuis: null, chrono_pause_secondes: 0 }
    : { chrono_debut: null }
}

/** Temps réellement passé en prédication sur une sortie. */
export function minutesSortie(s: Sortie): number {
  return Math.max(0, minutesEntre(s.heure_debut, s.heure_fin) - (s.pause_minutes || 0))
}

export function totalMinutes(sorties: Sortie[]): number {
  return sorties.reduce((t, s) => t + minutesSortie(s), 0)
}

export function joursDistincts(sorties: Sortie[]): number {
  return new Set(sorties.map((s) => s.date)).size
}

export function sortiesDuMois(carnet: Carnet, cle: string): Sortie[] {
  return carnet.sorties
    .filter((s) => moisCle(s.date) === cle)
    .sort((a, b) =>
      a.date === b.date
        ? a.heure_debut.localeCompare(b.heure_debut)
        : a.date.localeCompare(b.date),
    )
}

export function visitesDuMois(carnet: Carnet, cle: string): Visite[] {
  return carnet.visites.filter((v) => moisCle(v.date) === cle)
}

/** Cours bibliques dirigés dans le mois : personnes suivies en cours
 *  chez qui au moins une visite a été notée ce mois-là. */
export function coursDuMois(carnet: Carnet, cle: string): number {
  const visitees = new Set(visitesDuMois(carnet, cle).map((v) => v.personne_id))
  return carnet.personnes.filter((p) => p.statut === 'cours' && visitees.has(p.id)).length
}

export function visitesDeLaPersonne(carnet: Carnet, personneId: string): Visite[] {
  return carnet.visites
    .filter((v) => v.personne_id === personneId)
    .sort((a, b) => b.date.localeCompare(a.date))
}

export function derniereVisite(carnet: Carnet, personneId: string): Visite | null {
  return visitesDeLaPersonne(carnet, personneId)[0] ?? null
}

export function personneParId(carnet: Carnet, id: string): Personne | null {
  return carnet.personnes.find((p) => p.id === id) ?? null
}

/** Prochains passages prévus, un seul par personne, le plus proche d'abord. */
export function prochainsRendezVous(carnet: Carnet): Visite[] {
  const auj = new Date().toISOString().slice(0, 10)
  const parPersonne = new Map<string, Visite>()
  for (const v of carnet.visites) {
    if (!v.prochaine_visite || v.prochaine_visite < auj) continue
    const actuel = parPersonne.get(v.personne_id)
    if (!actuel || v.prochaine_visite < actuel.prochaine_visite!) {
      parPersonne.set(v.personne_id, v)
    }
  }
  return [...parPersonne.values()]
    .filter((v) => personneParId(carnet, v.personne_id))
    .sort((a, b) => a.prochaine_visite!.localeCompare(b.prochaine_visite!))
}

/** Pourquoi on propose de revoir cette personne, du plus urgent au moins urgent. */
export type RaisonRevoir = 'rdv-aujourdhui' | 'rdv-manque' | 'relance' | 'sans-visite'

export type SuggestionRevoir = {
  personne: Personne
  raison: RaisonRevoir
  /** Dernière visite notée : de quoi reprendre la conversation où elle s'est arrêtée. */
  visite: Visite | null
  /** Jours de retard sur le rendez-vous, ou depuis la dernière visite. */
  jours: number
  /** Heure du rendez-vous du jour, quand elle est précisée. */
  heure: string | null
  /** Pour départager les relances : le retard rapporté au délai de son statut. */
  retard: number
}

const ORDRE_RAISONS: RaisonRevoir[] = ['rdv-aujourdhui', 'rdv-manque', 'relance', 'sans-visite']

/** Qui revoir aujourd'hui (`auj`, « AAAA-MM-JJ ») : les rendez-vous du jour, ceux
 *  qui ont été manqués, puis les personnes sans nouvelles depuis trop longtemps.
 *  Une personne qui a un rendez-vous à venir n'est jamais relancée : elle a déjà
 *  sa date. Les personnes « en pause » ne sont jamais proposées. */
export function aRevoirAujourdhui(carnet: Carnet, auj: string): SuggestionRevoir[] {
  const visitesParPersonne = new Map<string, Visite[]>()
  for (const v of carnet.visites) {
    const liste = visitesParPersonne.get(v.personne_id)
    if (liste) liste.push(v)
    else visitesParPersonne.set(v.personne_id, [v])
  }

  const suggestions: SuggestionRevoir[] = []

  for (const personne of carnet.personnes) {
    if (personne.statut === 'pause') continue

    const visites = (visitesParPersonne.get(personne.id) ?? [])
      .sort((a, b) => b.date.localeCompare(a.date))
    const derniere = visites[0] ?? null

    const aVenir = visites.filter((v) => v.prochaine_visite && v.prochaine_visite >= auj)
    if (aVenir.length > 0) {
      const proche = aVenir.reduce((a, b) => (b.prochaine_visite! < a.prochaine_visite! ? b : a))
      if (proche.prochaine_visite === auj) {
        suggestions.push({
          personne, raison: 'rdv-aujourdhui', visite: derniere, jours: 0,
          heure: hhmm(proche.prochaine_heure) || null, retard: 0,
        })
      }
      continue
    }

    if (!derniere) {
      suggestions.push({ personne, raison: 'sans-visite', visite: null, jours: 0, heure: null, retard: 0 })
      continue
    }

    // La dernière visite avait fixé un rendez-vous dont la date est passée
    // (les rendez-vous à venir ont été traités plus haut) : il a été manqué.
    if (derniere.prochaine_visite) {
      suggestions.push({
        personne, raison: 'rdv-manque', visite: derniere,
        jours: joursEntre(derniere.prochaine_visite, auj), heure: null, retard: 0,
      })
      continue
    }

    const delai = DELAI_RELANCE_JOURS[personne.statut] ?? DELAI_RELANCE_JOURS.rencontre
    const depuis = joursEntre(derniere.date, auj)
    if (depuis >= delai) {
      suggestions.push({
        personne, raison: 'relance', visite: derniere, jours: depuis, heure: null, retard: depuis / delai,
      })
    }
  }

  return suggestions.sort((a, b) => {
    if (a.raison !== b.raison) return ORDRE_RAISONS.indexOf(a.raison) - ORDRE_RAISONS.indexOf(b.raison)
    switch (a.raison) {
      case 'rdv-aujourdhui': return (a.heure ?? '99:99').localeCompare(b.heure ?? '99:99')
      case 'rdv-manque': return a.jours - b.jours      // le plus récent d'abord : il est encore chaud
      case 'relance': return b.retard - a.retard
      default: return a.personne.nom.localeCompare(b.personne.nom, 'fr')
    }
  })
}

export function objectifMensuel(profil: Profil | null): number {
  if (!profil) return 0
  if (profil.objectif_heures !== null && profil.objectif_heures !== undefined) {
    return profil.objectif_heures
  }
  return SERVICES[profil.service]?.objectif ?? 0
}

/** Le rapport d'un mois : chiffres calculés, puis corrections manuelles. */
export type ChiffresRapport = {
  cle: string
  minutes: number
  jours: number
  heuresAuto: number
  heures: number
  coursAuto: number
  cours: number
  participe: boolean
  remarques: string
  envoye: boolean
  envoyeLe: string | null
}

export function chiffresRapport(carnet: Carnet, cle: string): ChiffresRapport {
  const sorties = sortiesDuMois(carnet, cle)
  const minutes = totalMinutes(sorties)
  const heuresAuto = Math.round(minutes / 60)
  const coursAuto = coursDuMois(carnet, cle)
  const saisi = carnet.rapports.find((r) => r.mois === cle)

  return {
    cle,
    minutes,
    jours: joursDistincts(sorties),
    heuresAuto,
    heures: saisi?.heures ?? heuresAuto,
    coursAuto,
    cours: saisi?.cours ?? coursAuto,
    participe: sorties.length > 0,
    remarques: saisi?.remarques ?? '',
    envoye: saisi?.envoye ?? false,
    envoyeLe: saisi?.envoye_le ?? null,
  }
}

export function texteRapport(chiffres: ChiffresRapport, profil: Profil | null): string {
  const lignes = [`Rapport d’activité — ${moisNomLocal(chiffres.cle)}`]
  if (profil?.nom) lignes.push(`Nom : ${profil.nom}`)
  lignes.push(`A participé au ministère : ${chiffres.participe ? 'oui' : 'non'}`)
  lignes.push(`Cours bibliques : ${chiffres.cours}`)
  lignes.push(`Heures : ${chiffres.heures}`)
  if (profil && profil.service !== 'proclamateur') {
    lignes.push(`Service : ${SERVICES[profil.service].nom}`)
  }
  if (chiffres.remarques) lignes.push(`Remarques : ${chiffres.remarques}`)
  return lignes.join('\n')
}

/** Import local pour éviter une dépendance circulaire d'affichage. */
function moisNomLocal(cle: string): string {
  const mois = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin',
                'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
  const [a, m] = cle.split('-')
  return `${mois[Number(m) - 1]} ${a}`
}

/** Total d'une année de service (1er septembre → 31 août). */
export function totalAnneeService(carnet: Carnet, annee: number): number {
  return totalMinutes(carnet.sorties.filter((s) => anneeService(moisCle(s.date)) === annee))
}

/** Nombre de semaines consécutives (jusqu'à aujourd'hui) avec au moins une
 *  sortie. La semaine en cours ne casse jamais la série tant qu'elle n'est
 *  pas terminée : elle compte dès qu'elle a une sortie, sinon on regarde
 *  simplement la semaine précédente. */
export function serieSemaines(carnet: Carnet): number {
  const semaines = new Set(carnet.sorties.map((s) => lundiDeLaSemaine(s.date)))
  let curseur = lundiDeLaSemaine(aujourdhui())
  if (!semaines.has(curseur)) curseur = joursDecales(curseur, -7)

  let compte = 0
  while (semaines.has(curseur)) {
    compte++
    curseur = joursDecales(curseur, -7)
  }
  return compte
}
