/** Liens pour joindre quelqu'un à partir de son numéro, tel qu'il a été saisi
 *  (le plus souvent au format local, sans indicatif de pays). */

/** Un lien « appeler » : marche avec n'importe quel format de numéro. */
export function lienAppel(telephone: string): string | null {
  const brut = telephone.trim()
  const chiffres = brut.replace(/\D/g, '')
  if (chiffres.length < 6) return null
  return `tel:${brut.startsWith('+') ? '+' : ''}${chiffres}`
}

/** Un lien WhatsApp, seulement si le numéro porte son indicatif (« +… » ou
 *  « 00… ») : deviner le pays d'un numéro local enverrait le message à un
 *  inconnu, il vaut mieux ne rien proposer. */
export function lienWhatsApp(telephone: string): string | null {
  const brut = telephone.trim().replace(/\(0\)/g, '')
  let chiffres = brut.replace(/\D/g, '')
  if (brut.startsWith('00')) chiffres = chiffres.slice(2)
  else if (!brut.startsWith('+')) return null
  return chiffres.length >= 8 ? `https://wa.me/${chiffres}` : null
}
