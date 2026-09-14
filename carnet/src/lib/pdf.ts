/** Un petit générateur de PDF, écrit à la main plutôt qu'avec une
 *  bibliothèque : le rapport tient sur une page de texte simple, largement
 *  à la portée du format PDF de base (objets, un flux de contenu, une
 *  table xref) — pas besoin d'ajouter une dépendance pour ça, ni de
 *  retenter une installation réseau pour un seul bouton.
 *
 *  Limites assumées : une page A4, deux polices standard (Helvetica,
 *  Helvetica-Bold), encodage WinAnsi — largement suffisant pour un
 *  rapport en français (les lettres accentées y occupent le même
 *  emplacement qu'en Latin-1, d'où le encodeurLatin1 ci-dessous). */

import type { ChiffresRapport } from './calculs'
import { SERVICES } from './constantes'
import { maj, moisNom } from './dates'
import type { Profil } from './types'

const LARGEUR = 595.28 // A4 en points (72 pt/pouce)
const HAUTEUR = 841.89
const MARGE = 50

const VERT_ACCENT = [0.184, 0.435, 0.384] as const // #2f6f62
const GRIS = [0.42, 0.45, 0.44] as const

/** Quelques signes de ponctuation « typographiques » que le correcteur
 *  automatique du téléphone glisse volontiers dans les remarques
 *  (apostrophe courbe, tirets longs, guillemets, points de suspension) :
 *  hors de l'intervalle Latin-1 mais présents dans WinAnsiEncoding, à un
 *  autre endroit — cette table les y renvoie plutôt que de les perdre. */
const PONCTUATION_WINANSI: Record<number, number> = {
  0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94,
  0x2013: 0x96, 0x2014: 0x97, 0x2026: 0x85,
  0x0152: 0x8c, 0x0153: 0x9c, // Œ, œ — « sœur », « œuvre »… courants ici
  0x0178: 0x9f, // Ÿ
}

/** Convertit une chaîne JS en octets « un caractère = un octet » :
 *  correct pour l'ASCII et pour les lettres françaises courantes,
 *  qui occupent le même point de code en WinAnsi qu'en UTF-16 (é=0xE9,
 *  è=0xE8, à=0xE0, ç=0xE7…). Un caractère vraiment hors de portée (rare
 *  dans ce rapport) devient un point d'interrogation plutôt que de
 *  corrompre le fichier. */
function versLatin1(s: string): Uint8Array<ArrayBuffer> {
  const octets = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i)
    octets[i] = code <= 0xff ? code : (PONCTUATION_WINANSI[code] ?? 0x3f)
  }
  return octets
}

/** Échappe les trois caractères spéciaux d'une chaîne littérale PDF. */
function echapper(s: string): string {
  return s.replace(/([()\\])/g, '\\$1')
}

class ConstructeurPdf {
  private morceaux: Uint8Array<ArrayBuffer>[] = []
  private taille = 0
  private decalagesObjets: number[] = [] // index = numéro d'objet - 1

  private ajouter(texte: string): void {
    const octets = versLatin1(texte)
    this.morceaux.push(octets)
    this.taille += octets.length
  }

  /** L'en-tête obligatoire, à écrire avant le premier objet. La seconde
   *  ligne (des octets non-ASCII en commentaire) est la convention
   *  habituelle pour signaler à qui lit le fichier qu'il est binaire. */
  entete(): void {
    this.ajouter('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n')
  }

  /** Démarre un nouvel objet numéroté et enregistre son décalage pour la xref. */
  objet(corps: string): void {
    this.decalagesObjets.push(this.taille)
    this.ajouter(`${this.decalagesObjets.length} 0 obj\n${corps}\nendobj\n`)
  }

  /** Un objet « stream » : la longueur est calculée automatiquement. */
  objetFlux(dictionnaire: string, contenu: string): void {
    const octetsContenu = versLatin1(contenu)
    this.decalagesObjets.push(this.taille)
    this.ajouter(`${this.decalagesObjets.length} 0 obj\n<< ${dictionnaire} /Length ${octetsContenu.length} >>\nstream\n`)
    this.morceaux.push(octetsContenu)
    this.taille += octetsContenu.length
    this.ajouter('\nendstream\nendobj\n')
  }

  assembler(objetRacine: number): Uint8Array<ArrayBuffer> {
    const decalageXref = this.taille
    const n = this.decalagesObjets.length
    let xref = `xref\n0 ${n + 1}\n0000000000 65535 f \n`
    for (const decalage of this.decalagesObjets) {
      xref += `${String(decalage).padStart(10, '0')} 00000 n \n`
    }
    xref += `trailer\n<< /Size ${n + 1} /Root ${objetRacine} 0 R >>\nstartxref\n${decalageXref}\n%%EOF`
    this.ajouter(xref)

    const resultat = new Uint8Array(this.taille)
    let position = 0
    for (const morceau of this.morceaux) {
      resultat.set(morceau, position)
      position += morceau.length
    }
    return resultat
  }
}

/** Découpe un texte en lignes d'au plus `max` caractères, mot par mot. */
function decouper(texte: string, max: number): string[] {
  const mots = texte.split(/\s+/).filter(Boolean)
  const lignes: string[] = []
  let ligne = ''
  for (const mot of mots) {
    const essai = ligne ? `${ligne} ${mot}` : mot
    if (essai.length > max && ligne) {
      lignes.push(ligne)
      ligne = mot
    } else {
      ligne = essai
    }
  }
  if (ligne) lignes.push(ligne)
  return lignes.length ? lignes : ['']
}

type Curseur = { x: number; y: number; police: 'F1' | 'F2'; taille: number }

/** Construit le flux de contenu (les instructions de dessin) de la page. */
function construireContenu(chiffres: ChiffresRapport, profil: Profil | null): string {
  const lignes: string[] = []
  const texte = (s: string, c: Curseur) =>
    lignes.push(`BT /${c.police} ${c.taille} Tf ${c.x.toFixed(1)} ${c.y.toFixed(1)} Td (${echapper(s)}) Tj ET`)
  const couleur = (rgb: readonly [number, number, number]) =>
    lignes.push(`${rgb[0]} ${rgb[1]} ${rgb[2]} rg ${rgb[0]} ${rgb[1]} ${rgb[2]} RG`)
  const trait = (y: number) => {
    lignes.push(`${MARGE} ${y.toFixed(1)} m ${LARGEUR - MARGE} ${y.toFixed(1)} l S`)
  }

  let y = HAUTEUR - 90

  couleur([0.12, 0.16, 0.15])
  texte("Rapport d'activité", { x: MARGE, y, police: 'F2', taille: 22 })

  y -= 24
  const sousTitre = maj(moisNom(chiffres.cle)) + (profil?.nom ? ` - ${profil.nom}` : '')
  couleur(GRIS)
  texte(sousTitre, { x: MARGE, y, police: 'F1', taille: 12 })

  y -= 14
  lignes.push('1.4 w')
  couleur(VERT_ACCENT)
  trait(y)

  y -= 34
  const service = profil?.service ?? 'proclamateur'
  const rangees: [string, string][] = [
    ['A participé au ministère', chiffres.participe ? 'Oui' : 'Non'],
    ['Cours bibliques', String(chiffres.cours)],
    ['Heures', String(chiffres.heures)],
  ]
  if (service !== 'proclamateur') rangees.push(['Service', SERVICES[service].nom])

  for (const [label, valeur] of rangees) {
    couleur(GRIS)
    texte(label, { x: MARGE, y, police: 'F1', taille: 12 })
    couleur([0.12, 0.16, 0.15])
    texte(valeur, { x: 340, y, police: 'F2', taille: 13 })
    y -= 26
  }

  y -= 10
  couleur(GRIS)
  texte('Remarques', { x: MARGE, y, police: 'F1', taille: 12 })
  y -= 20
  couleur([0.12, 0.16, 0.15])
  const remarqueLignes = chiffres.remarques ? decouper(chiffres.remarques, 78) : ['(aucune)']
  for (const l of remarqueLignes) {
    texte(l, { x: MARGE, y, police: 'F1', taille: 12 })
    y -= 17
  }

  y = 110
  lignes.push('0.7 w')
  couleur([0.82, 0.79, 0.73])
  trait(y)
  y -= 20
  couleur(GRIS)
  const heures = Math.floor(chiffres.minutes / 60)
  const minutes = Math.round(chiffres.minutes % 60)
  const duree = heures > 0 ? `${heures} h${minutes ? ` ${minutes}` : ''}` : `${minutes} min`
  texte(
    `Relevé détaillé : ${duree} sur ${chiffres.jours} jour${chiffres.jours > 1 ? 's' : ''} de service.`,
    { x: MARGE, y, police: 'F1', taille: 10.5 },
  )
  y -= 16
  const auj = new Date()
  const dateGen = `${String(auj.getDate()).padStart(2, '0')}/${String(auj.getMonth() + 1).padStart(2, '0')}/${auj.getFullYear()}`
  texte(`Carnet de prédication - généré le ${dateGen}`, { x: MARGE, y, police: 'F1', taille: 9.5 })

  return lignes.join('\n')
}

/** Rend le rapport en PDF (un seul fichier, une seule page). */
export function genererPdfRapport(chiffres: ChiffresRapport, profil: Profil | null): Uint8Array<ArrayBuffer> {
  const p = new ConstructeurPdf()
  p.entete()

  p.objet('<< /Type /Catalog /Pages 2 0 R >>') // 1
  p.objet('<< /Type /Pages /Kids [3 0 R] /Count 1 >>') // 2
  p.objet(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${LARGEUR} ${HAUTEUR}] `
    + '/Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>',
  ) // 3
  p.objetFlux('', construireContenu(chiffres, profil)) // 4
  p.objet('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>') // 5
  p.objet('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>') // 6

  return p.assembler(1)
}

/** Déclenche le téléchargement du PDF, comme la sauvegarde JSON des réglages. */
export function telechargerPdfRapport(chiffres: ChiffresRapport, profil: Profil | null, nomFichier: string): void {
  const octets = genererPdfRapport(chiffres, profil)
  const blob = new Blob([octets], { type: 'application/pdf' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = nomFichier
  document.body.appendChild(a)
  a.click()
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 500)
}
