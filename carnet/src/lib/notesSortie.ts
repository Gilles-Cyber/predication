/** Notes prises pendant une sortie, porte après porte, pour les retrouver
 *  à la fin dans la note de la sortie.
 *
 *  Gardées sur l'appareil (elles marchent donc sans réseau) et rattachées à
 *  UNE sortie en cours, identifiée par son heure de départ : dès qu'une
 *  autre sortie commence, les notes de la précédente ne reviennent jamais. */

export type NoteRapide = { t: number; texte: string }

type Stockage = { pour: string; notes: NoteRapide[] }

const cle = (userId: string) => `carnet:notesSortie:${userId}`

export function lireNotes(userId: string, sortie: string | null): NoteRapide[] {
  if (!sortie) return []
  try {
    const brut = localStorage.getItem(cle(userId))
    const s = brut ? (JSON.parse(brut) as Stockage) : null
    return s && s.pour === sortie ? s.notes : []
  } catch {
    return []
  }
}

export function ecrireNotes(userId: string, sortie: string, notes: NoteRapide[]): void {
  try {
    if (notes.length === 0) localStorage.removeItem(cle(userId))
    else localStorage.setItem(cle(userId), JSON.stringify({ pour: sortie, notes } satisfies Stockage))
  } catch (err) {
    console.warn('Notes de sortie non sauvegardées localement.', err)
  }
}

export function heureNote(n: NoteRapide): string {
  const d = new Date(n.t)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** Les notes mises bout à bout, une par ligne, avec l'heure : « 10:42 — … ». */
export function notesEnTexte(notes: NoteRapide[]): string {
  return notes.map((n) => `${heureNote(n)} — ${n.texte}`).join('\n')
}
