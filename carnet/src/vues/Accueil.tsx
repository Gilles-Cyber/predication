import { useEffect, useState } from 'react'
import { useCarnet } from '../donnees/CarnetContext'
import { Ico } from '../composants/Icones'
import { Carte, LigneSortie, PastilleDate, Stat, TeteCarte, Vide } from '../composants/Briques'
import {
  coursDuMois, joursDistincts, objectifMensuel, personneParId,
  prochainsRendezVous, serieSemaines, sortiesDuMois, totalMinutes, visitesDuMois,
} from '../lib/calculs'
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
        chronoDebut={carnet.profil?.chrono_debut ?? null}
        onDemarrer={() => majProfil({ chrono_debut: new Date().toISOString() })}
        onAnnuler={() => {
          if (confirm('Annuler cette sortie sans l’enregistrer ?')) {
            void majProfil({ chrono_debut: null })
          }
        }}
        onTerminer={(debut) => {
          void majProfil({ chrono_debut: null })
          onOuvrirSortie({
            date: iso(debut),
            heure_debut: `${pad(debut.getHours())}:${pad(debut.getMinutes())}`,
            heure_fin: heureMaintenant(),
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
  chronoDebut, onDemarrer, onAnnuler, onTerminer, onSaisirAlaMain,
}: {
  chronoDebut: string | null
  onDemarrer: () => void
  onAnnuler: () => void
  onTerminer: (debut: Date) => void
  onSaisirAlaMain: () => void
}) {
  const [, retracer] = useState(0)

  // Une seconde de battement pendant qu'une sortie est en cours.
  useEffect(() => {
    if (!chronoDebut) return
    const t = window.setInterval(() => retracer((n) => n + 1), 1000)
    return () => window.clearInterval(t)
  }, [chronoDebut])

  if (!chronoDebut) {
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

  const debut = new Date(chronoDebut)
  const secondes = Math.max(0, Math.floor((Date.now() - debut.getTime()) / 1000))
  const h = Math.floor(secondes / 3600)
  const m = Math.floor((secondes % 3600) / 60)
  const s = secondes % 60

  return (
    <div className="chrono">
      <div className="chrono-haut">Sortie en cours</div>
      <div className="chrono-valeur">
        {h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`}
      </div>
      <div className="chrono-depuis">
        Commencée à {pad(debut.getHours())}:{pad(debut.getMinutes())}
      </div>
      <div className="chrono-boutons">
        <button className="btn btn-blanc" onClick={() => onTerminer(debut)}>
          <Ico nom="stop" plein /> Terminer
        </button>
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
