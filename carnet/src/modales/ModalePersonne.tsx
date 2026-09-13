import { useState } from 'react'
import { Modale } from '../composants/Modale'
import { STATUTS, type StatutId } from '../lib/constantes'
import type { Personne } from '../lib/types'

type Props = {
  ouverte: boolean
  depart: Partial<Personne> | null
  onFermer: () => void
  onEnregistrer: (p: Omit<Personne, 'user_id'>) => void
  onSupprimer?: (id: string) => void
  nouvelId: () => string
}

export function ModalePersonne({
  ouverte, depart, onFermer, onEnregistrer, onSupprimer, nouvelId,
}: Props) {
  if (!ouverte || !depart) return null
  return (
    <Formulaire
      depart={depart}
      onFermer={onFermer}
      onEnregistrer={onEnregistrer}
      onSupprimer={onSupprimer}
      nouvelId={nouvelId}
    />
  )
}

function Formulaire({
  depart, onFermer, onEnregistrer, onSupprimer, nouvelId,
}: Omit<Props, 'ouverte'> & { depart: Partial<Personne> }) {
  const enModification = Boolean(depart.id)
  const [nom, setNom] = useState(depart.nom ?? '')
  const [adresse, setAdresse] = useState(depart.adresse ?? '')
  const [telephone, setTelephone] = useState(depart.telephone ?? '')
  const [statut, setStatut] = useState<StatutId>(depart.statut ?? 'rencontre')
  const [notes, setNotes] = useState(depart.notes ?? '')

  function valider() {
    if (!nom.trim()) return
    onEnregistrer({
      id: depart.id ?? nouvelId(),
      nom: nom.trim(),
      adresse: adresse.trim(),
      telephone: telephone.trim(),
      statut,
      notes: notes.trim(),
    })
  }

  return (
    <Modale
      ouverte
      titre={enModification ? 'Modifier la personne' : 'Nouvelle personne'}
      onFermer={onFermer}
      onValider={valider}
      onSupprimer={enModification && onSupprimer ? () => onSupprimer(depart.id!) : undefined}
    >
      <label className="champ">
        <span>Nom ou prénom</span>
        <input
          type="text" required value={nom} placeholder="Jeanne"
          onChange={(e) => setNom(e.target.value)}
        />
      </label>

      <label className="champ">
        <span>Adresse / quartier</span>
        <input
          type="text" value={adresse} placeholder="12 rue des Lilas — bâtiment B"
          onChange={(e) => setAdresse(e.target.value)}
        />
      </label>

      <div className="grille-2">
        <label className="champ">
          <span>Téléphone</span>
          <input
            type="tel" value={telephone} placeholder="Facultatif"
            onChange={(e) => setTelephone(e.target.value)}
          />
        </label>
        <label className="champ">
          <span>Situation</span>
          <select value={statut} onChange={(e) => setStatut(e.target.value as StatutId)}>
            {Object.entries(STATUTS).map(([id, s]) => (
              <option key={id} value={id}>{s.nom}</option>
            ))}
          </select>
        </label>
      </div>

      <label className="champ">
        <span>Ce qu’il faut retenir</span>
        <textarea
          rows={3} value={notes} onChange={(e) => setNotes(e.target.value)}
          placeholder="Centres d’intérêt, disponibilités, situation familiale…"
        />
      </label>
    </Modale>
  )
}
