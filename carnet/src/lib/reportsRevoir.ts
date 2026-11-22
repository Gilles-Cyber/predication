/** « Plus tard » sur la carte Aujourd'hui : une personne remise à plus tard
 *  disparaît de la liste jusqu'à une date, pour que celle qu'on ne peut pas
 *  joindre ne revienne pas chaque jour. Gardé sur l'appareil, comme les notes
 *  de sortie : c'est un confort personnel, pas une donnée du carnet. */

type Reports = Record<string, string> // identifiant de la personne -> date de retour

const cle = (userId: string) => `carnet:aRevoirReports:${userId}`

/** Les reports encore en vigueur à la date `auj` (« AAAA-MM-JJ »). */
export function lireReports(userId: string, auj: string): Reports {
  try {
    const brut = localStorage.getItem(cle(userId))
    const tous = brut ? (JSON.parse(brut) as Reports) : {}
    return Object.fromEntries(Object.entries(tous).filter(([, jusqua]) => jusqua > auj))
  } catch {
    return {}
  }
}

export function reporter(userId: string, personneId: string, jusqua: string, auj: string): void {
  try {
    const reports = { ...lireReports(userId, auj), [personneId]: jusqua }
    localStorage.setItem(cle(userId), JSON.stringify(reports))
  } catch (err) {
    console.warn('Report non sauvegardé localement.', err)
  }
}

export function viderReports(userId: string): void {
  try {
    localStorage.removeItem(cle(userId))
  } catch {
    /* rien à faire : le stockage de l'appareil est indisponible */
  }
}
