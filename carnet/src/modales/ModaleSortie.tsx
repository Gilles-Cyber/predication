import { useState } from 'react'
import { Modale } from '../composants/Modale'
import { FORMES } from '../lib/constantes'
import { aujourdhui, duree, minutesEntre } from '../lib/dates'
import type { Sortie } from '../lib/types'

export type BrouillonSortie = {
  /** Vient du bouton « Terminer » du chrono : le chrono ne sera vidé que
   *  si la sortie est enregistrée, pas si la fenêtre est simplement fermée. */
  depuisChrono?: boolean
  id?: string
  date?: string
  heure_debut?: string
  heure_fin?: string
  pause_minutes?: number
  formes?: string[]
  note?: string
}

type Props = {
  ouverte: boolean
  depart: BrouillonSortie | null
  onFermer: () => void
  onEnregistrer: (s: Omit<Sortie, 'user_id'>) => void
  onSupprimer?: (id: string) => void
  /** Heure de début sans heure de fin : la sortie est « en cours » et sera
   *  terminée plus tard depuis l'accueil. */
  onDemarrer: (debut: Date, pauseMinutes: number) => void
  nouvelId: () => string
}

export function ModaleSortie({
  ouverte, depart, onFermer, onEnregistrer, onSupprimer, onDemarrer, nouvelId,
}: Props) {
  // Rien n'est monté tant que la fenêtre est fermée : chaque ouverture
  // repart donc d'un formulaire propre.
  if (!ouverte || !depart) return null
  return (
    <Formulaire
      depart={depart}
      onFermer={onFermer}
      onEnregistrer={onEnregistrer}
      onSupprimer={onSupprimer}
      onDemarrer={onDemarrer}
      nouvelId={nouvelId}
    />
  )
}

function Formulaire({
  depart, onFermer, onEnregistrer, onSupprimer, onDemarrer, nouvelId,
}: Omit<Props, 'ouverte'> & { depart: BrouillonSortie }) {
  const enModification = Boolean(depart.id)
  const [date, setDate] = useState(depart.date ?? aujourdhui())
  const [debut, setDebut] = useState(depart.heure_debut ?? '')
  const [fin, setFin] = useState(depart.heure_fin ?? '')
  const [pause, setPause] = useState(String(depart.pause_minutes ?? ''))
  const [formes, setFormes] = useState<string[]>(depart.formes ?? [])
  const [note, setNote] = useState(depart.note ?? '')
  const [erreur, setErreur] = useState('')

  // Une sortie déjà enregistrée a forcément une fin ; pour une nouvelle,
  // l'heure de fin peut rester vide : on ne note alors que le départ.
  const departSeul = !enModification && Boolean(debut) && !fin
  const minutes = Math.max(0, minutesEntre(debut, fin) - (Number(pause) || 0))

  function basculer(id: string) {
    setFormes((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]))
  }

  function valider() {
    if (!date || !debut) return
    if (!fin) {
      if (enModification) return
      const heureDebut = new Date(`${date}T${debut}`)
      if (heureDebut.getTime() > Date.now() + 60_000) {
        setErreur('Cette heure de début est dans le futur : pour l’instant, on ne peut noter que ce qui a déjà commencé.')
        return
      }
      onDemarrer(heureDebut, Number(pause) || 0)
      return
    }
    onEnregistrer({
      id: depart.id ?? nouvelId(),
      date,
      heure_debut: debut,
      heure_fin: fin,
      pause_minutes: Number(pause) || 0,
      formes,
      note: note.trim(),
    })
  }

  return (
    <Modale
      ouverte
      titre={enModification ? 'Modifier la sortie' : 'Noter une sortie'}
      onFermer={onFermer}
      onValider={valider}
      libelleValider={departSeul ? 'Démarrer la sortie' : 'Enregistrer'}
      onSupprimer={enModification && onSupprimer ? () => onSupprimer(depart.id!) : undefined}
    >
      <label className="champ">
        <span>Date</span>
        <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
      </label>

      <div className="grille-2">
        <label className="champ">
          <span>Heure de début</span>
          <input
            type="time" required value={debut}
            onChange={(e) => { setDebut(e.target.value); setErreur('') }}
          />
        </label>
        <label className="champ">
          <span>{enModification ? 'Heure de fin' : 'Heure de fin (facultative)'}</span>
          <input
            type="time" required={enModification} value={fin}
            onChange={(e) => { setFin(e.target.value); setErreur('') }}
          />
        </label>
      </div>

      {departSeul && (
        <p className="message message-info">
          Sans heure de fin, la sortie est notée « en cours » depuis {debut} : vous
          la terminerez depuis l’accueil, en choisissant l’heure de fin à ce moment-là.
        </p>
      )}
      {erreur && <p className="message message-erreur">{erreur}</p>}

      <label className="champ">
        <span>Pause éventuelle (minutes)</span>
        <input
          type="number" min={0} max={600} step={5} placeholder="0"
          value={pause} onChange={(e) => setPause(e.target.value)}
        />
      </label>

      <p className="apercu-duree">
        {debut && fin ? `Durée retenue : ${duree(minutes)}` : 'Durée : —'}
      </p>

      <fieldset className="champ">
        <legend>Forme de prédication</legend>
        <div className="puces">
          {FORMES.map((f) => (
            <button
              key={f.id} type="button" className="puce"
              aria-pressed={formes.includes(f.id)}
              onClick={() => basculer(f.id)}
            >
              {f.nom}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="champ">
        <span>Notes de la sortie</span>
        <textarea
          rows={3} value={note} onChange={(e) => setNote(e.target.value)}
          placeholder="Territoire, compagnon, personnes rencontrées en route…"
        />
      </label>
    </Modale>
  )
}
