import type { ReactNode } from 'react'
import { Ico, type NomIcone } from './Icones'
import { MOIS, dateMoyenne, duree, pad } from '../lib/dates'
import { nomForme } from '../lib/constantes'
import { minutesSortie } from '../lib/calculs'
import type { Sortie } from '../lib/types'

export function Stat({ valeur, libelle }: { valeur: ReactNode; libelle: string }) {
  return (
    <div className="stat">
      <div className="stat-val">{valeur}</div>
      <div className="stat-lib">{libelle}</div>
    </div>
  )
}

export function Vide({ icone, titre, sous }: { icone: NomIcone; titre: string; sous?: string }) {
  return (
    <div className="vide">
      <Ico nom={icone} />
      <p>{titre}</p>
      {sous && <p>{sous}</p>}
    </div>
  )
}

export function Carte({ children }: { children: ReactNode }) {
  return <div className="carte">{children}</div>
}

export function TeteCarte({
  icone, titre, children,
}: { icone: NomIcone; titre: string; children?: ReactNode }) {
  return (
    <div className="carte-tete">
      <Ico nom={icone} />
      <h2>{titre}</h2>
      {children && <><span className="espace" />{children}</>}
    </div>
  )
}

/** Pastille de date : le quantième au-dessus du mois abrégé. */
export function PastilleDate({ date, or = false }: { date: string; or?: boolean }) {
  const d = new Date(`${date}T12:00:00`)
  return (
    <span className={or ? 'ligne-pastille or' : 'ligne-pastille'}>
      {pad(d.getDate())}
      <br />
      {MOIS[d.getMonth()].slice(0, 3)}
    </span>
  )
}

export function LigneSortie({ sortie, onClic }: { sortie: Sortie; onClic: () => void }) {
  const formes = (sortie.formes ?? []).map(nomForme).join(' · ')
  const note = sortie.note ?? ''
  return (
    <button className="ligne" onClick={onClic}>
      <PastilleDate date={sortie.date} />
      <span className="ligne-corps">
        <span className="ligne-titre">
          {sortie.heure_debut} – {sortie.heure_fin}
          {sortie.pause_minutes > 0 && (
            <span className="etiq" style={{ marginLeft: 6 }}>−{sortie.pause_minutes} min</span>
          )}
        </span>
        <span className="ligne-sous">
          {formes || dateMoyenne(sortie.date)}
          {note && ` — ${note.length > 70 ? `${note.slice(0, 70)}…` : note}`}
        </span>
      </span>
      <span className="ligne-fin">
        <strong>{duree(minutesSortie(sortie))}</strong>
      </span>
    </button>
  )
}
