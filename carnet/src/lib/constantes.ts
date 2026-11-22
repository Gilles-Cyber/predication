/** Vocabulaire du carnet. Ces identifiants sont ceux stockés en base :
 *  les modifier demande une migration. */

export const FORMES = [
  { id: 'porte', nom: 'Porte-à-porte' },
  { id: 'public', nom: 'Témoignage public' },
  { id: 'informel', nom: 'Témoignage informel' },
  { id: 'nouvelle', nom: 'Nouvelles visites' },
  { id: 'cours', nom: 'Cours biblique' },
  { id: 'lettres', nom: 'Lettres' },
  { id: 'telephone', nom: 'Téléphone' },
  { id: 'campagne', nom: 'Campagne spéciale' },
] as const

export type FormeId = (typeof FORMES)[number]['id']

export function nomForme(id: string): string {
  return FORMES.find((f) => f.id === id)?.nom ?? id
}

export const STATUTS = {
  rencontre: { nom: 'Première rencontre', classe: 'etiq-or' },
  visite: { nom: 'Nouvelle visite', classe: 'etiq-accent' },
  cours: { nom: 'Cours biblique', classe: 'etiq-accent' },
  pause: { nom: 'En pause', classe: '' },
} as const

export type StatutId = keyof typeof STATUTS

/** Au bout de combien de jours sans nouvelles on propose de revoir quelqu'un.
 *  Un cours se dirige en principe chaque semaine ; une simple rencontre peut
 *  attendre plus longtemps avant de refroidir. « En pause » n'est jamais relancé. */
export const DELAI_RELANCE_JOURS: Record<Exclude<StatutId, 'pause'>, number> = {
  cours: 8,
  visite: 14,
  rencontre: 21,
}

export const SERVICES = {
  proclamateur: { nom: 'Proclamateur', objectif: 0 },
  auxiliaire: { nom: 'Pionnier auxiliaire', objectif: 30 },
  permanent: { nom: 'Pionnier permanent', objectif: 50 },
  special: { nom: 'Pionnier spécial', objectif: 100 },
} as const

export type ServiceId = keyof typeof SERVICES

export const SUJETS_COURANTS = [
  'Le Royaume de Dieu',
  "La résurrection et l'espérance",
  'Pourquoi Dieu permet la souffrance',
  'Le nom de Dieu',
  'La prière',
  'La vie de famille',
  'Qui est Jésus Christ ?',
  "L'avenir de la terre",
]
