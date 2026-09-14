import { useState } from 'react'
import { useCarnet } from '../donnees/CarnetContext'
import { useToast } from '../composants/Toast'
import { Ico } from '../composants/Icones'
import { Carte, Stat, TeteCarte } from '../composants/Briques'
import { ChampNombre, ChampTexte } from '../composants/ChampDiffere'
import { SERVICES } from '../lib/constantes'
import {
  chiffresRapport, totalAnneeService, totalMinutes, sortiesDuMois, texteRapport,
} from '../lib/calculs'
import {
  MOIS, anneeService, aujourdhui, dateLongue, duree, maj, moisCle, moisDecale, moisNom,
} from '../lib/dates'
import { telechargerPdfRapport } from '../lib/pdf'

export function Rapport() {
  const { carnet, enregistrerRapport } = useCarnet()
  const toast = useToast()
  const [cle, setCle] = useState(() => moisCle(aujourdhui()))

  const c = chiffresRapport(carnet, cle)
  const service = carnet.profil?.service ?? 'proclamateur'

  const partageDisponible = typeof navigator.share === 'function'

  async function copier() {
    const texte = texteRapport(c, carnet.profil)
    try {
      await navigator.clipboard.writeText(texte)
      toast('Rapport copié.')
    } catch {
      window.prompt('Copiez le texte ci-dessous :', texte)
    }
  }

  async function partager() {
    const texte = texteRapport(c, carnet.profil)
    try {
      await navigator.share({ title: 'Rapport d’activité', text: texte })
    } catch (err) {
      // La personne a simplement annulé le partage : rien à signaler.
      if ((err as Error)?.name === 'AbortError') return
      await copier()
    }
  }

  function telechargerPdf() {
    telechargerPdfRapport(c, carnet.profil, `rapport-${cle}.pdf`)
    toast('PDF téléchargé.')
  }

  return (
    <>
      <Carte>
        <div className="cal-tete no-print">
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

        <div className="no-print" style={{ padding: '0 18px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="grille-2">
            <label className="champ">
              <span>Heures à déclarer</span>
              <ChampNombre
                valeur={c.heures}
                onValider={(v) => void enregistrerRapport(cle, { heures: v })}
              />
            </label>
            <label className="champ">
              <span>Cours bibliques</span>
              <ChampNombre
                valeur={c.cours}
                onValider={(v) => void enregistrerRapport(cle, { cours: v })}
              />
            </label>
          </div>

          <p className="note-aide">
            Calculé depuis le journal : <strong>{duree(c.minutes)}</strong> sur {c.jours}
            {c.jours > 1 ? ' jours' : ' jour'}, soit {c.heuresAuto} h arrondies
            {c.coursAuto > 0 && `, et ${c.coursAuto} ${c.coursAuto > 1 ? 'cours bibliques' : 'cours biblique'}`}.
            {' '}Vous pouvez corriger les deux cases ci-dessus si besoin.
          </p>

          <label className="champ">
            <span>Remarques pour le secrétaire</span>
            <ChampTexte
              multiligne lignes={2} valeur={c.remarques} placeholder="Facultatif"
              onValider={(v) => void enregistrerRapport(cle, { remarques: v })}
            />
          </label>

          <label className="bascule">
            <input
              type="checkbox" checked={c.envoye}
              onChange={(e) => void enregistrerRapport(cle, {
                envoye: e.target.checked,
                envoye_le: e.target.checked ? aujourdhui() : null,
              })}
            />
            <span className="bascule-txt">
              Rapport remis
              <small>
                {c.envoye && c.envoyeLe
                  ? `Coché le ${dateLongue(c.envoyeLe)}`
                  : 'Cochez une fois le rapport transmis.'}
              </small>
            </span>
          </label>
        </div>
      </Carte>

      {/* La feuille imprimable */}
      <div className="feuille">
        <div className="feuille-entete">
          <h2>Rapport d’activité</h2>
          <p>{maj(moisNom(cle))}{carnet.profil?.nom ? ` — ${carnet.profil.nom}` : ''}</p>
        </div>
        <dl className="feuille-lignes">
          <div className="feuille-ligne">
            <dt>A participé au ministère</dt>
            <dd className="txt">{c.participe ? 'Oui' : 'Non'}</dd>
          </div>
          <div className="feuille-ligne">
            <dt>Cours bibliques</dt>
            <dd>{c.cours}</dd>
          </div>
          <div className="feuille-ligne">
            <dt>Heures</dt>
            <dd>{c.heures}</dd>
          </div>
          {service !== 'proclamateur' && (
            <div className="feuille-ligne">
              <dt>Service</dt>
              <dd className="txt">{SERVICES[service].nom}</dd>
            </div>
          )}
          <div className="feuille-ligne">
            <dt>Remarques</dt>
            <dd className="txt">{c.remarques || '—'}</dd>
          </div>
        </dl>
        <div className="feuille-pied">
          Relevé détaillé : {duree(c.minutes)} sur {c.jours} {c.jours > 1 ? 'jours' : 'jour'} de service.
        </div>
      </div>

      <div className="actions-rangee no-print">
        {partageDisponible ? (
          <button className="btn btn-plein" onClick={partager}>
            <Ico nom="partager" /> Partager
          </button>
        ) : (
          <button className="btn btn-plein" onClick={copier}>
            <Ico nom="copie" /> Copier le texte
          </button>
        )}
        <button className="btn btn-contour" onClick={telechargerPdf}>
          <Ico nom="pdf" /> Télécharger le PDF
        </button>
        <button className="btn btn-contour" onClick={() => window.print()}>
          <Ico nom="imprimer" /> Imprimer
        </button>
      </div>

      <BilanAnnee cle={cle} />
    </>
  )
}

function BilanAnnee({ cle }: { cle: string }) {
  const { carnet } = useCarnet()
  const annee = anneeService(cle)
  const mois = [] as string[]
  for (let m = 9; m <= 12; m++) mois.push(`${annee - 1}-${String(m).padStart(2, '0')}`)
  for (let m = 1; m <= 8; m++) mois.push(`${annee}-${String(m).padStart(2, '0')}`)

  const totaux = mois.map((m) => totalMinutes(sortiesDuMois(carnet, m)))
  const total = totalAnneeService(carnet, annee)
  const maxi = Math.max(1, ...totaux)
  const moisServis = totaux.filter((t) => t > 0).length
  const moisActuel = mois.indexOf(moisCle(aujourdhui()))

  return (
    <Carte>
      <div className="no-print">
        <TeteCarte icone="rapport" titre={`Année de service ${annee - 1}–${annee}`} />
        <div className="stats" style={{ padding: '14px 18px 4px' }}>
          <Stat valeur={duree(total)} libelle="depuis septembre" />
          <Stat valeur={moisServis ? duree(total / moisServis) : '—'} libelle="par mois en moyenne" />
          <Stat
            valeur={carnet.personnes.filter((p) => p.statut === 'cours').length}
            libelle="cours en cours"
          />
          <Stat
            valeur={carnet.visites.filter((v) => anneeService(moisCle(v.date)) === annee).length}
            libelle="visites notées"
          />
        </div>

        <GraphiqueAnnee mois={mois} totaux={totaux} moisActuel={moisActuel} />

        <div className="bilan-annee" style={{ padding: '14px 0 8px' }}>
          {mois.map((m, i) => (
            <div className="bilan-ligne" key={m}>
              <span className="bilan-mois">{MOIS[Number(m.split('-')[1]) - 1]}</span>
              <span className="bilan-barre">
                <i style={{ width: `${Math.round((totaux[i] / maxi) * 100)}%` }} />
              </span>
              <span className="bilan-val">{totaux[i] ? duree(totaux[i]) : '—'}</span>
            </div>
          ))}
        </div>
      </div>
    </Carte>
  )
}

/** L'allure de l'année en un coup d'œil. Le détail exact reste dans la
 *  liste mois par mois juste en dessous : le graphique montre la forme,
 *  la liste donne les chiffres. */
function GraphiqueAnnee({ mois, totaux, moisActuel }: { mois: string[]; totaux: number[]; moisActuel: number }) {
  const largeur = 320
  const hauteur = 100
  const gaucheDroite = 6
  const haut = 14
  const bas = 82 // ligne de base
  const maxi = Math.max(1, ...totaux)

  const x = (i: number) => gaucheDroite + (i * (largeur - 2 * gaucheDroite)) / (mois.length - 1)
  const y = (v: number) => haut + (1 - v / maxi) * (bas - haut)

  const ligne = mois.map((_, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(totaux[i]).toFixed(1)}`).join(' ')
  const aire = `${ligne} L ${x(mois.length - 1).toFixed(1)} ${bas} L ${x(0).toFixed(1)} ${bas} Z`

  return (
    <svg className="graphique-annee" viewBox={`0 0 ${largeur} ${hauteur}`} role="img"
      aria-label="Heures par mois de l’année de service, en courbe">
      <line className="base" x1={gaucheDroite} y1={bas} x2={largeur - gaucheDroite} y2={bas} />
      <path className="aire" d={aire} />
      <path className="ligne" d={ligne} />
      {mois.map((m, i) => (
        <g key={m}>
          {totaux[i] > 0 && (
            <circle
              className={i === moisActuel ? 'point actuel' : 'point'}
              cx={x(i)} cy={y(totaux[i])} r={i === moisActuel ? 3.4 : 2.4}
            >
              <title>{`${moisNom(m)} : ${duree(totaux[i])}`}</title>
            </circle>
          )}
          {i % 2 === 0 && (
            <text className="etiquette" x={x(i)} y={94} textAnchor="middle">
              {MOIS[Number(m.split('-')[1]) - 1].slice(0, 3)}
            </text>
          )}
        </g>
      ))}
    </svg>
  )
}
