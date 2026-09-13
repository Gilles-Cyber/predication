import { useEffect, useState } from 'react'

/** Un champ qui se laisse taper librement et n'enregistre qu'en le quittant.
 *
 *  Sans cela, chaque frappe déclencherait une écriture vers le serveur :
 *  on attend que la saisie soit finie. */

type PropsTexte = {
  valeur: string
  onValider: (v: string) => void
  multiligne?: boolean
  lignes?: number
  placeholder?: string
}

export function ChampTexte({ valeur, onValider, multiligne, lignes = 2, placeholder }: PropsTexte) {
  const [brouillon, setBrouillon] = useState(valeur)
  useEffect(() => setBrouillon(valeur), [valeur])

  const valider = () => { if (brouillon !== valeur) onValider(brouillon) }

  return multiligne ? (
    <textarea
      rows={lignes} value={brouillon} placeholder={placeholder}
      onChange={(e) => setBrouillon(e.target.value)}
      onBlur={valider}
    />
  ) : (
    <input
      type="text" value={brouillon} placeholder={placeholder}
      onChange={(e) => setBrouillon(e.target.value)}
      onBlur={valider}
    />
  )
}

type PropsNombre = {
  valeur: number | null
  onValider: (v: number | null) => void
  min?: number
  step?: number
  placeholder?: string
}

export function ChampNombre({ valeur, onValider, min = 0, step = 1, placeholder }: PropsNombre) {
  const [brouillon, setBrouillon] = useState(valeur === null ? '' : String(valeur))
  useEffect(() => setBrouillon(valeur === null ? '' : String(valeur)), [valeur])

  function valider() {
    const suivant = brouillon.trim() === '' ? null : Number(brouillon)
    if (suivant !== null && Number.isNaN(suivant)) return
    if (suivant !== valeur) onValider(suivant)
  }

  return (
    <input
      type="number" min={min} step={step} placeholder={placeholder}
      value={brouillon}
      onChange={(e) => setBrouillon(e.target.value)}
      onBlur={valider}
    />
  )
}
