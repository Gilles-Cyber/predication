import { useState } from 'react'
import { Modale } from '../composants/Modale'
import { Ico } from '../composants/Icones'
import { ZoneRappels } from '../composants/ZoneRappels'
import { SUJETS_COURANTS } from '../lib/constantes'
import { aujourdhui } from '../lib/dates'
import type { Personne, Visite } from '../lib/types'

type Props = {
  ouverte: boolean
  depart: Partial<Visite> | null
  personnes: Personne[]
  onFermer: () => void
  onEnregistrer: (v: Omit<Visite, 'user_id'>) => void
  onSupprimer?: (id: string) => void
  nouvelId: () => string
}

export function ModaleVisite({
  ouverte, depart, personnes, onFermer, onEnregistrer, onSupprimer, nouvelId,
}: Props) {
  if (!ouverte || !depart || personnes.length === 0) return null
  return (
    <Formulaire
      depart={depart}
      personnes={personnes}
      onFermer={onFermer}
      onEnregistrer={onEnregistrer}
      onSupprimer={onSupprimer}
      nouvelId={nouvelId}
    />
  )
}

function Formulaire({
  depart, personnes, onFermer, onEnregistrer, onSupprimer, nouvelId,
}: Omit<Props, 'ouverte'> & { depart: Partial<Visite> }) {
  const enModification = Boolean(depart.id)
  const triees = [...personnes].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))

  const [personneId, setPersonneId] = useState(depart.personne_id ?? triees[0].id)
  const [date, setDate] = useState(depart.date ?? aujourdhui())
  const [minutes, setMinutes] = useState(String(depart.minutes || ''))
  const [sujet, setSujet] = useState(depart.sujet ?? '')
  const [publication, setPublication] = useState(depart.publication ?? '')
  const [question, setQuestion] = useState(depart.question ?? '')
  const [prochaine, setProchaine] = useState(depart.prochaine_visite ?? '')
  const [prochaineHeure, setProchaineHeure] = useState(depart.prochaine_heure ?? '')
  const [notes, setNotes] = useState(depart.notes ?? '')

  function valider() {
    if (!personneId || !date) return
    onEnregistrer({
      id: depart.id ?? nouvelId(),
      personne_id: personneId,
      date,
      minutes: Number(minutes) || 0,
      sujet: sujet.trim(),
      publication: publication.trim(),
      question: question.trim(),
      prochaine_visite: prochaine || null,
      prochaine_heure: prochaineHeure || null,
      notes: notes.trim(),
    })
  }

  return (
    <Modale
      ouverte
      titre={enModification ? 'Modifier la visite' : 'Noter une visite'}
      onFermer={onFermer}
      onValider={valider}
      onSupprimer={enModification && onSupprimer ? () => onSupprimer(depart.id!) : undefined}
    >
      <label className="champ">
        <span>Personne</span>
        <select required value={personneId} onChange={(e) => setPersonneId(e.target.value)}>
          {triees.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nom}{p.adresse ? ` — ${p.adresse}` : ''}
            </option>
          ))}
        </select>
      </label>

      <div className="grille-2">
        <label className="champ">
          <span>Date de la visite</span>
          <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="champ">
          <span>Durée (minutes)</span>
          <input
            type="number" min={0} step={5} placeholder="15"
            value={minutes} onChange={(e) => setMinutes(e.target.value)}
          />
        </label>
      </div>

      <label className="champ">
        <span>Sujet abordé</span>
        <input
          type="text" list="sujets-courants" value={sujet}
          placeholder="Pourquoi Dieu permet la souffrance"
          onChange={(e) => setSujet(e.target.value)}
        />
      </label>
      <datalist id="sujets-courants">
        {SUJETS_COURANTS.map((s) => <option key={s} value={s} />)}
      </datalist>

      <label className="champ">
        <span>Publication ou vidéo laissée</span>
        <input
          type="text" value={publication} placeholder="Brochure, tract, vidéo…"
          onChange={(e) => setPublication(e.target.value)}
        />
      </label>

      <label className="champ">
        <span>Question laissée en suspens</span>
        <input
          type="text" value={question} placeholder="À reprendre la prochaine fois"
          onChange={(e) => setQuestion(e.target.value)}
        />
      </label>

      <fieldset className="rdv">
        <legend><Ico nom="cloche" /> Prochain rendez-vous</legend>
        <p className="note-aide">
          Quand repassez-vous ? Il apparaîtra dans « À revoir » sur l’accueil, et une
          notification vous préviendra à l’heure choisie (sans heure : le matin même).
        </p>
        <div className="grille-2">
          <label className="champ">
            <span>Date</span>
            <input type="date" value={prochaine} onChange={(e) => setProchaine(e.target.value)} />
          </label>
          <label className="champ">
            <span>Heure</span>
            <input type="time" value={prochaineHeure} onChange={(e) => setProchaineHeure(e.target.value)} />
          </label>
        </div>
        <ZoneRappels pour="rendez-vous" />
      </fieldset>

      <label className="champ">
        <span>Comment ça s’est passé</span>
        <textarea
          rows={3} value={notes} onChange={(e) => setNotes(e.target.value)}
          placeholder="Réaction, ambiance, ce qu’elle a dit…"
        />
      </label>
    </Modale>
  )
}
