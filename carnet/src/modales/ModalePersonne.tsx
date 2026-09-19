import { useState } from 'react'
import { Modale } from '../composants/Modale'
import { Ico } from '../composants/Icones'
import { ZoneRappels } from '../composants/ZoneRappels'
import { STATUTS, type StatutId } from '../lib/constantes'
import { aujourdhui, joursDecales } from '../lib/dates'
import type { Personne } from '../lib/types'

/** Quand repasser voir une personne qu'on vient de rencontrer. */
export type Retour = { date: string; heure: string }

type Props = {
  ouverte: boolean
  depart: Partial<Personne> | null
  onFermer: () => void
  onEnregistrer: (p: Omit<Personne, 'user_id'>, retour?: Retour) => void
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
  const [retourDate, setRetourDate] = useState('')
  const [retourHeure, setRetourHeure] = useState('')

  const demain = joursDecales(aujourdhui(), 1)
  const semaine = joursDecales(aujourdhui(), 7)

  function valider() {
    if (!nom.trim()) return
    onEnregistrer(
      {
        id: depart.id ?? nouvelId(),
        nom: nom.trim(),
        adresse: adresse.trim(),
        telephone: telephone.trim(),
        statut,
        notes: notes.trim(),
      },
      !enModification && retourDate ? { date: retourDate, heure: retourHeure } : undefined,
    )
  }

  const choisir = (d: string) => setRetourDate((actuelle) => (actuelle === d ? '' : d))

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

      {!enModification && (
        <fieldset className="rdv">
          <legend><Ico nom="cloche" /> Revenir la voir</legend>
          <p className="note-aide">
            Choisissez quand repasser : cette rencontre est alors notée comme première
            visite, la personne apparaît dans « À revoir » et le rappel vous prévient.
          </p>
          <div className="puces">
            <button type="button" className="puce" aria-pressed={retourDate === demain} onClick={() => choisir(demain)}>
              Demain
            </button>
            <button type="button" className="puce" aria-pressed={retourDate === semaine} onClick={() => choisir(semaine)}>
              Dans 1 semaine
            </button>
          </div>
          <div className="grille-2">
            <label className="champ">
              <span>Date</span>
              <input type="date" value={retourDate} onChange={(e) => setRetourDate(e.target.value)} />
            </label>
            <label className="champ">
              <span>Heure (facultative)</span>
              <input type="time" value={retourHeure} onChange={(e) => setRetourHeure(e.target.value)} />
            </label>
          </div>
          <ZoneRappels pour="rendez-vous" />
        </fieldset>
      )}
    </Modale>
  )
}
