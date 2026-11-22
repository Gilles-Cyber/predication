/** Dates et durées, en français. Fonctions pures, reprises telles quelles
 *  de la première version du carnet. */

export const MOIS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
]
export const JOURS_LONGS = [
  'dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi',
]
export const JOURS_COURTS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']

export const pad = (n: number) => String(n).padStart(2, '0')

export const iso = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export const aujourdhui = () => iso(new Date())

export const heureMaintenant = () => {
  const d = new Date()
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export const maj = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

/** Postgres renvoie « 09:00:00 » ; l'application manipule « 09:00 ». */
export const hhmm = (t: string | null | undefined) => (t ? t.slice(0, 5) : '')

/** Minutes entre deux heures « HH:MM ». Gère le passage de minuit. */
export function minutesEntre(debut: string, fin: string): number {
  if (!debut || !fin) return 0
  const [h1, m1] = hhmm(debut).split(':').map(Number)
  const [h2, m2] = hhmm(fin).split(':').map(Number)
  let d = h2 * 60 + m2 - (h1 * 60 + m1)
  if (d < 0) d += 24 * 60
  return d
}

/** « 2 h 45 », « 45 min », « 3 h » */
export function duree(min: number): string {
  const t = Math.max(0, Math.round(min))
  const h = Math.floor(t / 60)
  const m = t % 60
  if (h === 0) return `${m} min`
  return m === 0 ? `${h} h` : `${h} h ${pad(m)}`
}

/** Version compacte pour les cases du calendrier : « 2h30 ». */
export function dureeCourte(min: number): string {
  const t = Math.max(0, Math.round(min))
  const h = Math.floor(t / 60)
  const m = t % 60
  if (h === 0) return `${m}min`
  return m === 0 ? `${h}h` : `${h}h${pad(m)}`
}

export function dateLongue(s: string): string {
  const d = new Date(`${s}T12:00:00`)
  return `${JOURS_LONGS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}`
}

export function dateMoyenne(s: string): string {
  const d = new Date(`${s}T12:00:00`)
  return `${JOURS_LONGS[d.getDay()].slice(0, 3)}. ${d.getDate()} ${MOIS[d.getMonth()]}`
}

export const moisCle = (s: string) => s.slice(0, 7)

export function moisNom(cle: string): string {
  const [a, m] = cle.split('-')
  return `${MOIS[Number(m) - 1]} ${a}`
}

export function moisDecale(cle: string, n: number): string {
  const [a, m] = cle.split('-').map(Number)
  const d = new Date(a, m - 1 + n, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

/** Année de service : du 1er septembre au 31 août. */
export function anneeService(cle: string): number {
  const [a, m] = cle.split('-').map(Number)
  return m >= 9 ? a + 1 : a
}

export function moisDeLAnneeService(annee: number): string[] {
  const l: string[] = []
  for (let m = 9; m <= 12; m++) l.push(`${annee - 1}-${pad(m)}`)
  for (let m = 1; m <= 8; m++) l.push(`${annee}-${pad(m)}`)
  return l
}

/** Nombre de jours entiers entre aujourd'hui et une date. */
export function joursAvant(dateIso: string): number {
  const cible = new Date(`${dateIso}T12:00:00`).getTime()
  const base = new Date(`${aujourdhui()}T12:00:00`).getTime()
  return Math.round((cible - base) / 86_400_000)
}

/** Jours entiers de `de` à `a` (positif si `a` est plus tard). */
export function joursEntre(de: string, a: string): number {
  const debut = new Date(`${de}T12:00:00`).getTime()
  const fin = new Date(`${a}T12:00:00`).getTime()
  return Math.round((fin - debut) / 86_400_000)
}

/** « hier », « il y a 5 jours », « il y a 3 semaines », « il y a 2 mois ». */
export function ilYa(jours: number): string {
  if (jours <= 0) return "aujourd'hui"
  if (jours === 1) return 'hier'
  if (jours < 14) return `il y a ${jours} jours`
  if (jours < 60) return `il y a ${Math.round(jours / 7)} semaines`
  return `il y a ${Math.round(jours / 30)} mois`
}

export function quand(dateIso: string): string {
  const j = joursAvant(dateIso)
  if (j === 0) return "aujourd'hui"
  if (j === 1) return 'demain'
  if (j < 0) return `il y a ${-j} jours`
  return `dans ${j} jours`
}

/** Le lundi de la semaine contenant cette date (clé pour grouper par semaine). */
export function lundiDeLaSemaine(dateIso: string): string {
  const d = new Date(`${dateIso}T12:00:00`)
  const decalage = (d.getDay() + 6) % 7 // 0 = lundi
  d.setDate(d.getDate() - decalage)
  return iso(d)
}

/** Une date décalée de n jours (n négatif pour reculer). */
export function joursDecales(dateIso: string, n: number): string {
  const d = new Date(`${dateIso}T12:00:00`)
  d.setDate(d.getDate() + n)
  return iso(d)
}
