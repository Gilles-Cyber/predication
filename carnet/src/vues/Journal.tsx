import { useState } from 'react'
import { useCarnet } from '../donnees/CarnetContext'
import { Ico } from '../composants/Icones'
import { Carte, LigneSortie, TeteCarte, Vide } from '../composants/Briques'
import { joursDistincts, minutesSortie, sortiesDuMois, totalMinutes } from '../lib/calculs'
import {
  JOURS_COURTS, aujourdhui, dureeCourte, duree, moisCle, moisDecale, moisNom, pad,
} from '../lib/dates'
import type { BrouillonSortie } from '../modales/ModaleSortie'
import type { Sortie } from '../lib/types'

type Props = {
  onOuvrirSortie: (depart: BrouillonSortie) => void
  onAllerRapport: () => void
}

export function Journal({ onOuvrirSortie, onAllerRapport }: Props) {
  const { carnet } = useCarnet()
  const [cle, setCle] = useState(() => moisCle(aujourdhui()))

  const duMois = sortiesDuMois(carnet, cle)
  const minutes = totalMinutes(duMois)
  const jours = joursDistincts(duMois)

  return (
    <>
      <Carte>
        <div className="cal-tete">
          <span className="cal-mois">{moisNom(cle)}</span>
          <span className="cal-nav">
            <button
              className="btn btn-fantome btn-icone" aria-label="Mois précédent"
              onClick={() => setCle(moisDecale(cle, -1))}
            >
              <Ico nom="fleche-g" />
            </button>
            <button
              className="btn btn-fantome btn-icone" aria-label="Mois suivant"
              onClick={() => setCle(moisDecale(cle, 1))}
            >
              <Ico nom="fleche-d" />
            </button>
          </span>
        </div>

        <Calendrier cle={cle} sorties={duMois} onChoisirJour={(date) => onOuvrirSortie({ date })} />

        <div className="cal-legende">
          <span><span className="cal-swatch" /> Jour de prédication</span>
          <span>Appuyez sur un jour pour ajouter une sortie.</span>
        </div>
      </Carte>

      <div className="carte total-mois">
        <div className="total-bloc">
          <p className="total-lib">Total de {moisNom(cle)}</p>
          <p className="total-val">{duree(minutes)}</p>
          <p className="total-sous">
            {jours} {jours > 1 ? 'jours de service' : 'jour de service'}
            {' · '}{duMois.length} {duMois.length > 1 ? 'sorties' : 'sortie'}
            {jours > 0 && ` · ${duree(minutes / jours)} par jour`}
          </p>
        </div>
        <button className="total-arrondi" onClick={onAllerRapport}>
          <span>à déclarer</span>
          <strong>{Math.round(minutes / 60)} h</strong>
        </button>
      </div>

      <Carte>
        <TeteCarte icone="journal" titre="Le détail">
          <button className="btn btn-contour btn-sm" onClick={() => onOuvrirSortie({})}>
            <Ico nom="plus" /> Ajouter
          </button>
        </TeteCarte>
        {duMois.length === 0 ? (
          <Vide
            icone="journal"
            titre={`Aucune sortie en ${moisNom(cle)}.`}
            sous="Appuyez sur « Ajouter » pour en noter une."
          />
        ) : (
          <div className="liste">
            {[...duMois].reverse().map((s) => (
              <LigneSortie key={s.id} sortie={s} onClic={() => onOuvrirSortie(s)} />
            ))}
          </div>
        )}
      </Carte>
    </>
  )
}

function Calendrier({
  cle, sorties, onChoisirJour,
}: {
  cle: string
  sorties: Sortie[]
  onChoisirJour: (date: string) => void
}) {
  const [an, mois] = cle.split('-').map(Number)
  const premier = new Date(an, mois - 1, 1)
  const decalage = (premier.getDay() + 6) % 7           // semaine commençant lundi
  const nbJours = new Date(an, mois, 0).getDate()
  const auj = aujourdhui()

  const parJour = new Map<string, number>()
  for (const s of sorties) {
    parJour.set(s.date, (parJour.get(s.date) ?? 0) + minutesSortie(s))
  }

  return (
    <div className="cal-grille">
      {JOURS_COURTS.map((j, i) => (
        <div className="cal-jour-nom" key={i}>{j}</div>
      ))}
      {Array.from({ length: decalage }, (_, i) => <div key={`v${i}`} />)}
      {Array.from({ length: nbJours }, (_, i) => {
        const jour = i + 1
        const date = `${an}-${pad(mois)}-${pad(jour)}`
        const min = parJour.get(date) ?? 0
        const classes = ['cal-case']
        if (min > 0) classes.push('actif')
        if (date === auj) classes.push('auj')
        return (
          <button
            key={date} className={classes.join(' ')}
            onClick={() => onChoisirJour(date)}
            aria-label={`${jour} — ${min > 0 ? duree(min) : 'aucune sortie'}`}
          >
            <span>{jour}</span>
            {min > 0 && <span className="cal-min">{dureeCourte(min)}</span>}
          </button>
        )
      })}
    </div>
  )
}
