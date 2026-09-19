import { useEffect, useState } from 'react'
import { useCarnet } from '../donnees/CarnetContext'
import { Ico } from '../composants/Icones'
import { Carte, LigneSortie, PastilleDate, Stat, TeteCarte, Vide } from '../composants/Briques'
import {
  coursDuMois, etatChrono, joursDistincts, objectifMensuel, personneParId,
  prochainsRendezVous, remiseAZeroChrono, serieSemaines, sortiesDuMois, totalMinutes,
  visitesDuMois,
} from '../lib/calculs'
import type { Profil } from '../lib/types'
import {
  JOURS_LONGS, MOIS, aujourdhui, duree, heureMaintenant, iso, maj, moisCle, pad, quand,
} from '../lib/dates'
import type { BrouillonSortie } from '../modales/ModaleSortie'

type Props = {
  onOuvrirSortie: (depart: BrouillonSortie) => void
  onOuvrirPersonne: (id: string) => void
  onAllerJournal: () => void
}

export function Accueil({ onOuvrirSortie, onOuvrirPersonne, onAllerJournal }: Props) {
  const { carnet, majProfil } = useCarnet()
  const cle = moisCle(aujourdhui())

  const duMois = sortiesDuMois(carnet, cle)
  const minutes = totalMinutes(duMois)
  const jours = joursDistincts(duMois)
  const cours = coursDuMois(carnet, cle)
  const objectif = objectifMensuel(carnet.profil)
  const rdv = prochainsRendezVous(carnet).slice(0, 5)
  const serie = serieSemaines(carnet)

  const dernieres = [...carnet.sorties]
    .sort((a, b) => `${b.date}${b.heure_debut}`.localeCompare(`${a.date}${a.heure_debut}`))
    .slice(0, 5)

  return (
    <>
      <BlocChrono
        profil={carnet.profil}
        onDemarrer={() => majProfil({ chrono_debut: new Date().toISOString() })}
        onPause={() => void majProfil({ chrono_pause_depuis: new Date().toISOString() })}
        onReprendre={() => {
          const e = etatChrono(carnet.profil, Date.now())
          if (!e?.pauseDepuis) return
          const duree = Math.round((Date.now() - e.pauseDepuis.getTime()) / 1000)
          void majProfil({ chrono_pause_depuis: null, chrono_pause_secondes: e.pauseTerminee + duree })
        }}
        onAnnuler={() => {
          if (confirm('Annuler cette sortie sans l’enregistrer ?')) {
            void majProfil(remiseAZeroChrono(carnet.profil))
          }
        }}
        onTerminer={() => {
          const e = etatChrono(carnet.profil, Date.now())
          if (!e) return
          void majProfil(remiseAZeroChrono(carnet.profil))
          // Terminée en pause : la sortie s'arrête là où la pause a commencé,
          // ce qui donne exactement le temps que le compteur affichait.
          const fin = e.pauseDepuis ?? new Date()
          const pause = Math.min(600, Math.round(e.pauseTerminee / 60))
          onOuvrirSortie({
            date: iso(e.debut),
            heure_debut: `${pad(e.debut.getHours())}:${pad(e.debut.getMinutes())}`,
            heure_fin: `${pad(fin.getHours())}:${pad(fin.getMinutes())}`,
            ...(pause > 0 ? { pause_minutes: pause } : {}),
          })
        }}
        onSaisirAlaMain={() => onOuvrirSortie({})}
      />

      {serie > 0 && (
        <div className="badge-serie">
          <Ico nom="flamme" plein />
          {serie === 1 ? 'Une semaine de service — continuez !' : `${serie} semaines de suite`}
        </div>
      )}

      {objectif > 0 && <JaugeObjectif minutes={minutes} objectif={objectif} cle={cle} />}

      <div className="stats">
        <Stat valeur={duree(minutes)} libelle="ce mois-ci" />
        <Stat valeur={jours} libelle={jours > 1 ? 'jours de service' : 'jour de service'} />
        <Stat valeur={visitesDuMois(carnet, cle).length} libelle="visites notées" />
        <Stat valeur={cours} libelle={cours > 1 ? 'cours bibliques' : 'cours biblique'} />
      </div>

      <Carte>
        <TeteCarte icone="cloche" titre="À revoir" />
        {rdv.length === 0 ? (
          <Vide
            icone="cloche"
            titre="Aucune visite prévue."
            sous="Quand vous notez une visite, indiquez la date du prochain passage : elle apparaîtra ici."
          />
        ) : (
          <div className="liste">
            {rdv.map((v) => {
              const p = personneParId(carnet, v.personne_id)!
              return (
                <button key={v.id} className="ligne" onClick={() => onOuvrirPersonne(p.id)}>
                  <PastilleDate date={v.prochaine_visite!} />
                  <span className="ligne-corps">
                    <span className="ligne-titre">{p.nom}</span>
                    <span className="ligne-sous">
                      {v.question
                        ? `Question en suspens : ${v.question}`
                        : v.sujet
                          ? `Dernier sujet : ${v.sujet}`
                          : 'À revoir'}
                    </span>
                  </span>
                  <span className="ligne-fin">
                    <strong>{quand(v.prochaine_visite!)}</strong>
                    {v.prochaine_heure ?? ''}
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </Carte>

      <Carte>
        <TeteCarte icone="journal" titre="Dernières sorties">
          <button className="btn btn-fantome btn-sm" onClick={onAllerJournal}>Tout voir</button>
        </TeteCarte>
        {dernieres.length === 0 ? (
          <Vide
            icone="journal"
            titre="Le carnet est encore vide."
            sous="Appuyez sur « Commencer » ci-dessus, ou notez une sortie déjà faite."
          />
        ) : (
          <div className="liste">
            {dernieres.map((s) => (
              <LigneSortie
                key={s.id}
                sortie={s}
                onClic={() => onOuvrirSortie(s)}
              />
            ))}
          </div>
        )}
      </Carte>
    </>
  )
}

/* ---------------------------------------------------------------- */

function BlocChrono({
  profil, onDemarrer, onPause, onReprendre, onAnnuler, onTerminer, onSaisirAlaMain,
}: {
  profil: Profil | null
  onDemarrer: () => void
  onPause: () => void
  onReprendre: () => void
  onAnnuler: () => void
  onTerminer: () => void
  onSaisirAlaMain: () => void
}) {
  const [, retracer] = useState(0)
  const enCours = Boolean(profil?.chrono_debut)

  // Une seconde de battement pendant qu'une sortie est en cours.
  useEffect(() => {
    if (!enCours) return
    const t = window.setInterval(() => retracer((n) => n + 1), 1000)
    return () => window.clearInterval(t)
  }, [enCours])

  const etat = etatChrono(profil, Date.now())

  if (!etat) {
    return (
      <div className="chrono">
        <div className="chrono-haut">Prêt à partir</div>
        <div className="chrono-valeur">{maj(JOURS_LONGS[new Date().getDay()])}</div>
        <div className="chrono-depuis">
          Il est {heureMaintenant()}. Lancez le compteur en partant, arrêtez-le en rentrant.
        </div>
        <div className="chrono-boutons">
          <button className="btn btn-blanc" onClick={onDemarrer}>
            <Ico nom="play" plein /> Commencer
          </button>
          <button className="btn" onClick={onSaisirAlaMain}>Saisir à la main</button>
        </div>
      </div>
    )
  }

  const { secondes, enPause, debut, pauseDepuis, pauseTerminee } = etat
  const h = Math.floor(secondes / 3600)
  const m = Math.floor((secondes % 3600) / 60)
  const s = secondes % 60
  const pauseTotale = pauseTerminee + (pauseDepuis ? Math.floor((Date.now() - pauseDepuis.getTime()) / 1000) : 0)

  return (
    <div className={enPause ? 'chrono chrono--pause' : 'chrono'}>
      <div className="chrono-haut">{enPause ? 'En pause' : 'Sortie en cours'}</div>
      <div className="chrono-valeur">
        {h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`}
      </div>
      <div className="chrono-depuis">
        Commencée à {pad(debut.getHours())}:{pad(debut.getMinutes())}
        {pauseTotale >= 30 && ` · pauses : ${duree(pauseTotale / 60)}`}
      </div>
      <div className="chrono-boutons">
        {enPause ? (
          <>
            <button className="btn btn-blanc" onClick={onReprendre}>
              <Ico nom="play" plein /> Reprendre
            </button>
            <button className="btn" onClick={onTerminer}>
              <Ico nom="stop" plein /> Terminer
            </button>
          </>
        ) : (
          <>
            <button className="btn btn-blanc" onClick={onTerminer}>
              <Ico nom="stop" plein /> Terminer
            </button>
            <button className="btn" onClick={onPause}>
              <Ico nom="pause" plein /> Pause
            </button>
          </>
        )}
        <button className="btn" onClick={onAnnuler}>Annuler</button>
      </div>
    </div>
  )
}

function JaugeObjectif({ minutes, objectif, cle }: { minutes: number; objectif: number; cle: string }) {
  const pct = Math.min(100, Math.round((minutes / 60 / objectif) * 100))
  const circonference = 2 * Math.PI * 40
  const restant = Math.max(0, objectif * 60 - minutes)
  const atteint = pct >= 100

  return (
    <div className={atteint ? 'carte carte-pad objectif objectif--atteint' : 'carte carte-pad objectif'}>
      <div className="anneau">
        <svg viewBox="0 0 92 92" aria-hidden="true">
          <circle className="piste" cx="46" cy="46" r="40" />
          <circle
            className="jauge" cx="46" cy="46" r="40"
            strokeDasharray={`${((circonference * pct) / 100).toFixed(1)} ${circonference.toFixed(1)}`}
          />
        </svg>
        <div className="anneau-txt">{atteint ? <Ico nom="check" /> : `${pct}%`}</div>
        {atteint && (
          <div className="confettis" aria-hidden="true">
            {Array.from({ length: 8 }, (_, i) => <i key={i} />)}
          </div>
        )}
      </div>
      <div className="objectif-txt">
        <h3>{duree(minutes)} sur {objectif} h</h3>
        <p>
          {restant === 0
            ? 'Objectif atteint. Félicitations !'
            : `Encore ${duree(restant)} d’ici la fin de ${MOIS[Number(cle.split('-')[1]) - 1]}.`}
        </p>
      </div>
    </div>
  )
}
