/** Persistance locale : le carnet doit rester consultable et modifiable
 *  sans réseau — on note ses heures en prédication, parfois sans réseau.
 *
 *  Deux choses sont gardées dans le navigateur :
 *    · un miroir du carnet, pour l'afficher immédiatement au démarrage ;
 *    · une file d'écritures non encore parvenues au serveur.
 *
 *  Chaque écriture porte un identifiant choisi par le client, donc la
 *  rejouer plusieurs fois donne le même résultat qu'une seule fois. */

import type { Carnet, EcritureEnAttente } from '../lib/types'
import { CARNET_VIDE } from '../lib/types'

const prefixeCache = 'carnet:miroir:'
const prefixeFile = 'carnet:enAttente:'

function lire<T>(cle: string, defaut: T): T {
  try {
    const brut = localStorage.getItem(cle)
    return brut ? (JSON.parse(brut) as T) : defaut
  } catch {
    return defaut
  }
}

function ecrire(cle: string, valeur: unknown): void {
  try {
    localStorage.setItem(cle, JSON.stringify(valeur))
  } catch (err) {
    // Mémoire pleine ou navigation privée : on continue sans miroir.
    console.warn('Sauvegarde locale impossible.', err)
  }
}

export function lireMiroir(userId: string): Carnet {
  return lire<Carnet>(prefixeCache + userId, CARNET_VIDE)
}

export function ecrireMiroir(userId: string, carnet: Carnet): void {
  ecrire(prefixeCache + userId, carnet)
}

export function lireFile(userId: string): EcritureEnAttente[] {
  return lire<EcritureEnAttente[]>(prefixeFile + userId, [])
}

export function ecrireFile(userId: string, file: EcritureEnAttente[]): void {
  ecrire(prefixeFile + userId, file)
}

/** Ajoute une écriture, en remplaçant celle qui visait déjà la même ligne :
 *  seul le dernier état d'une ligne a besoin d'être envoyé. Le remplacement
 *  se fait sur place — une fiche modifiée deux fois hors ligne doit rester
 *  avant les visites qui la citent, sinon le serveur refuserait celles-ci. */
export function empiler(userId: string, ecriture: EcritureEnAttente): EcritureEnAttente[] {
  const file = lireFile(userId)
  const i = file.findIndex((e) => e.cle === ecriture.cle)
  if (i === -1) file.push(ecriture)
  else file[i] = ecriture
  ecrireFile(userId, file)
  return file
}

/** Retire de la file une écriture traitée. Comparée aussi par horodatage :
 *  si la même ligne a été modifiée entre-temps, la version plus récente reste. */
export function retirer(userId: string, traitee: EcritureEnAttente): EcritureEnAttente[] {
  const file = lireFile(userId).filter(
    (e) => !(e.cle === traitee.cle && e.horodatage === traitee.horodatage),
  )
  ecrireFile(userId, file)
  return file
}

/** Une personne supprimée emporte ses visites : celles qui n'ont jamais
 *  quitté l'appareil n'ont plus de raison de partir (le serveur les refuserait). */
export function retirerVisitesDe(userId: string, personneId: string): EcritureEnAttente[] {
  const file = lireFile(userId).filter(
    (e) => !(e.table === 'visites' && e.operation === 'upsert' && e.ligne.personne_id === personneId),
  )
  ecrireFile(userId, file)
  return file
}

export function oublierTout(userId: string): void {
  try {
    localStorage.removeItem(prefixeCache + userId)
    localStorage.removeItem(prefixeFile + userId)
  } catch {
    /* rien à faire */
  }
}
