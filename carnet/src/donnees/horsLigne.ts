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
 *  seul le dernier état d'une ligne a besoin d'être envoyé. */
export function empiler(userId: string, ecriture: EcritureEnAttente): EcritureEnAttente[] {
  const file = lireFile(userId).filter((e) => e.cle !== ecriture.cle)
  file.push(ecriture)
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
