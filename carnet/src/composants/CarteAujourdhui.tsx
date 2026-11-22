import { useMemo, useState } from 'react'
import { useCarnet } from '../donnees/CarnetContext'
import { Ico } from './Icones'
import { Carte, TeteCarte, Vide } from './Briques'
import { aRevoirAujourdhui, type RaisonRevoir, type SuggestionRevoir } from '../lib/calculs'
import { lienAppel, lienWhatsApp } from '../lib/contact'
import { aujourdhui, dateMoyenne, ilYa, joursDecales } from '../lib/dates'
import { lireReports, reporter, viderReports } from '../lib/reportsRevoir'

const LIMITE = 5
const JOURS_DE_REPORT = 7

const ETIQUETTES: Record<RaisonRevoir, { libelle: string; classe: string }> = {
  'rdv-aujourdhui': { libelle: "Aujourd'hui", classe: 'etiq-accent' },
  'rdv-manque': { libelle: 'Rendez-vous manqué', classe: 'etiq-rouge' },
  relance: { libelle: 'À relancer', classe: 'etiq-or' },
  'sans-visite': { libelle: 'Sans visite', classe: '' },
}

function phrase(s: SuggestionRevoir): string {
  switch (s.raison) {
    case 'rdv-aujourdhui': return "Rendez-vous prévu aujourd'hui"
    case 'rdv-manque': return `Rendez-vous manqué ${ilYa(s.jours)}`
    case 'relance': return `Dernière visite ${ilYa(s.jours)}`
    default: return "Aucune visite notée pour l'instant"
  }
}

/** Ce dont on parlait la dernière fois, pour reprendre où la conversation s'était arrêtée. */
function contexte(s: SuggestionRevoir): string | null {
  const v = s.visite
  const texte = v?.question ? `Question en suspens : ${v.question}` : v?.sujet ? `Dernier sujet : ${v.sujet}` : null
  if (!texte) return null
  return texte.length > 90 ? `${texte.slice(0, 90)}…` : texte
}

export function CarteAujourdhui({ onOuvrirPersonne }: { onOuvrirPersonne: (id: string) => void }) {
  const { carnet } = useCarnet()
  const userId = carnet.profil?.id ?? ''
  const auj = aujourdhui()
  const [reports, setReports] = useState(() => lireReports(userId, auj))
  const [toutVoir, setToutVoir] = useState(false)

  const toutes = useMemo(() => aRevoirAujourdhui(carnet, auj), [carnet, auj])
  const suggestions = toutes.filter((s) => s.raison === 'rdv-aujourdhui' || !reports[s.personne.id])
  const remisesAPlusTard = toutes.length - suggestions.length

  // Rien à proposer à quelqu'un qui n'a encore noté personne.
  if (carnet.personnes.length === 0) return null

  const visibles = toutVoir ? suggestions : suggestions.slice(0, LIMITE)
  const reste = suggestions.length - visibles.length

  function remettreAPlusTard(personneId: string) {
    reporter(userId, personneId, joursDecales(auj, JOURS_DE_REPORT), auj)
    setReports(lireReports(userId, auj))
  }

  function toutRemettre() {
    viderReports(userId)
    setReports({})
  }

  return (
    <Carte>
      <TeteCarte icone="soleil" titre="Aujourd’hui">
        <span className="carte-tete-date">{dateMoyenne(auj)}</span>
      </TeteCarte>

      {visibles.length === 0 ? (
        <Vide
          icone="check"
          titre="Rien d’urgent aujourd’hui."
          sous="Personne n’attend de vos nouvelles. Bonne sortie !"
        />
      ) : (
        <div className="liste">
          {visibles.map((s) => {
            const p = s.personne
            const appel = lienAppel(p.telephone)
            const whatsapp = lienWhatsApp(p.telephone)
            const peutReporter = s.raison !== 'rdv-aujourdhui'
            const suite = contexte(s)
            const etiquette = ETIQUETTES[s.raison]
            return (
              <div className="revoir" key={p.id}>
                <button className="ligne" onClick={() => onOuvrirPersonne(p.id)}>
                  <span className={s.raison === 'rdv-aujourdhui' ? 'ligne-pastille' : 'ligne-pastille or'}>
                    {p.nom.trim().charAt(0).toUpperCase() || '?'}
                  </span>
                  <span className="ligne-corps">
                    <span className="ligne-titre">{p.nom}</span>
                    <span className="ligne-sous">{phrase(s)}</span>
                    {suite && <span className="ligne-sous">{suite}</span>}
                    <span className="etiqs">
                      <span className={`etiq ${etiquette.classe}`}>{etiquette.libelle}</span>
                    </span>
                  </span>
                  {s.heure && (
                    <span className="ligne-fin"><strong>{s.heure}</strong></span>
                  )}
                </button>
                {(appel || whatsapp || peutReporter) && (
                  <div className="revoir-actions">
                    {appel && (
                      <a className="btn btn-contour btn-sm" href={appel}>
                        <Ico nom="telephone" /> Appeler
                      </a>
                    )}
                    {whatsapp && (
                      <a className="btn btn-contour btn-sm" href={whatsapp} target="_blank" rel="noopener noreferrer">
                        <Ico nom="message" /> WhatsApp
                      </a>
                    )}
                    {peutReporter && (
                      <button className="btn btn-fantome btn-sm" onClick={() => remettreAPlusTard(p.id)}>
                        Plus tard
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {reste > 0 && (
        <p className="revoir-note">
          <button className="lien-discret" onClick={() => setToutVoir(true)}>
            Voir {reste === 1 ? 'la personne suivante' : `les ${reste} autres personnes`}
          </button>
        </p>
      )}
      {remisesAPlusTard > 0 && (
        <p className="revoir-note">
          {remisesAPlusTard === 1 ? '1 personne remise' : `${remisesAPlusTard} personnes remises`} à plus tard.{' '}
          <button className="lien-discret" onClick={toutRemettre}>Les réafficher</button>
        </p>
      )}
    </Carte>
  )
}
