/** Couleur d'accent au choix — un réglage propre à cet appareil (pas
 *  synchronisé entre appareils, contrairement au thème clair/sombre :
 *  purement décoratif, ça ne mérite pas une colonne dans la base). */

export type AccentId = 'foret' | 'ardoise' | 'bordeaux' | 'ambre'

type JeuDeTons = {
  accent: string
  accentFort: string
  accentDoux: string
  pleinFond: string
  pleinFond2: string
  pleinTexte: string
}

type Preset = { nom: string; swatch: string; clair: JeuDeTons; sombre: JeuDeTons }

export const ACCENTS: Record<AccentId, Preset> = {
  foret: {
    nom: 'Forêt',
    swatch: '#2f6f62',
    clair: { accent: '#2f6f62', accentFort: '#255a4f', accentDoux: '#e4efeb', pleinFond: '#2f6f62', pleinFond2: '#255a4f', pleinTexte: '#ffffff' },
    sombre: { accent: '#6fb9a6', accentFort: '#8fcfbe', accentDoux: '#1c2e2b', pleinFond: '#2a675a', pleinFond2: '#1c4a40', pleinTexte: '#eaf6f2' },
  },
  ardoise: {
    nom: 'Ardoise',
    swatch: '#3c6e91',
    clair: { accent: '#3c6e91', accentFort: '#2f5773', accentDoux: '#e6eef4', pleinFond: '#3c6e91', pleinFond2: '#2f5773', pleinTexte: '#ffffff' },
    sombre: { accent: '#7fb3d9', accentFort: '#a3cbe8', accentDoux: '#16232d', pleinFond: '#34597a', pleinFond2: '#213e54', pleinTexte: '#eaf3fa' },
  },
  bordeaux: {
    nom: 'Bordeaux',
    swatch: '#8a3b46',
    clair: { accent: '#8a3b46', accentFort: '#6f2e37', accentDoux: '#f5e6e8', pleinFond: '#8a3b46', pleinFond2: '#6f2e37', pleinTexte: '#ffffff' },
    sombre: { accent: '#e29aa3', accentFort: '#eab8bf', accentDoux: '#2c1418', pleinFond: '#7a323c', pleinFond2: '#5c2229', pleinTexte: '#fbeaec' },
  },
  ambre: {
    nom: 'Ambre',
    swatch: '#a06a1f',
    clair: { accent: '#a06a1f', accentFort: '#855819', accentDoux: '#f8ecd8', pleinFond: '#a06a1f', pleinFond2: '#855819', pleinTexte: '#ffffff' },
    sombre: { accent: '#e0ab5c', accentFort: '#edc182', accentDoux: '#2b2011', pleinFond: '#8f5c1a', pleinFond2: '#6e4713', pleinTexte: '#fbf1e0' },
  },
}

const CLE = 'carnet:accent'

export function lireAccent(): AccentId {
  try {
    const v = localStorage.getItem(CLE)
    return v && v in ACCENTS ? (v as AccentId) : 'foret'
  } catch {
    return 'foret'
  }
}

export function ecrireAccent(id: AccentId): void {
  try {
    localStorage.setItem(CLE, id)
  } catch {
    /* navigation privée ou mémoire pleine : le choix ne survivra pas, tant pis */
  }
}

/** Pose les six variables de couleur sur la page, pour le jeu clair ou sombre. */
export function appliquerAccent(id: AccentId, sombreActif: boolean): void {
  const jeu = ACCENTS[id][sombreActif ? 'sombre' : 'clair']
  const racine = document.documentElement.style
  racine.setProperty('--accent', jeu.accent)
  racine.setProperty('--accent-fort', jeu.accentFort)
  racine.setProperty('--accent-doux', jeu.accentDoux)
  racine.setProperty('--plein-fond', jeu.pleinFond)
  racine.setProperty('--plein-fond-2', jeu.pleinFond2)
  racine.setProperty('--plein-texte', jeu.pleinTexte)
}
