import { useMemo, useState } from 'react'
import { useCarnet } from '../donnees/CarnetContext'
import { Ico } from '../composants/Icones'
import { Carte, TeteCarte, Vide } from '../composants/Briques'
import { STATUTS, type StatutId } from '../lib/constantes'
import { derniereVisite, personneParId, visitesDeLaPersonne } from '../lib/calculs'
import { dateLongue, dateMoyenne, duree, maj } from '../lib/dates'
import type { Personne, Visite } from '../lib/types'

type Props = {
  personneOuverte: string | null
  onOuvrirPersonne: (id: string | null) => void
  onModifierPersonne: (p: Partial<Personne>) => void
  onOuvrirVisite: (v: Partial<Visite>) => void
}

export function Personnes(props: Props) {
  const { carnet } = useCarnet()
  if (props.personneOuverte) {
    const p = personneParId(carnet, props.personneOuverte)
    if (p) return <Fiche personne={p} {...props} />
  }
  return <Liste {...props} />
}

/* ======================= La liste ======================= */

function Liste({ onOuvrirPersonne, onModifierPersonne }: Props) {
  const { carnet } = useCarnet()
  const [recherche, setRecherche] = useState('')
  const [filtre, setFiltre] = useState<StatutId | 'tous'>('tous')

  const comptes = useMemo(() => {
    const c: Record<string, number> = { tous: carnet.personnes.length }
    for (const id of Object.keys(STATUTS)) {
      c[id] = carnet.personnes.filter((p) => p.statut === id).length
    }
    return c
  }, [carnet.personnes])

  const resultats = useMemo(() => {
    const q = recherche.trim().toLowerCase()
    const liste = carnet.personnes.filter((p) => {
      if (filtre !== 'tous' && p.statut !== filtre) return false
      if (!q) return true
      const sujets = visitesDeLaPersonne(carnet, p.id)
        .map((v) => [v.sujet, v.notes, v.publication, v.question].join(' '))
        .join(' ')
      return `${p.nom} ${p.adresse} ${p.notes} ${p.telephone} ${sujets}`
        .toLowerCase()
        .includes(q)
    })
    return liste.sort((a, b) => {
      const va = derniereVisite(carnet, a.id)?.date ?? ''
      const vb = derniereVisite(carnet, b.id)?.date ?? ''
      return vb.localeCompare(va)
    })
  }, [carnet, filtre, recherche])

  return (
    <>
      <div className="recherche">
        <input
          type="search" value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          placeholder="Chercher un nom, une adresse, un sujet…"
          aria-label="Chercher une personne"
        />
      </div>

      <div className="filtres">
        <button className="puce" aria-pressed={filtre === 'tous'} onClick={() => setFiltre('tous')}>
          Toutes{comptes.tous ? ` · ${comptes.tous}` : ''}
        </button>
        {Object.entries(STATUTS).map(([id, s]) => (
          <button
            key={id} className="puce" aria-pressed={filtre === id}
            onClick={() => setFiltre(id as StatutId)}
          >
            {s.nom}{comptes[id] ? ` · ${comptes[id]}` : ''}
          </button>
        ))}
      </div>

      <Carte>
        <TeteCarte icone="personnes" titre="Personnes rencontrées">
          <button className="btn btn-contour btn-sm" onClick={() => onModifierPersonne({})}>
            <Ico nom="plus" /> Ajouter
          </button>
        </TeteCarte>

        {resultats.length === 0 ? (
          <Vide
            icone="personnes"
            titre={carnet.personnes.length
              ? 'Personne ne correspond à cette recherche.'
              : 'Aucune personne notée pour l’instant.'}
            sous={carnet.personnes.length
              ? undefined
              : 'Ajoutez la première personne rencontrée : son nom, où elle habite, ce dont vous avez parlé.'}
          />
        ) : (
          <div className="liste">
            {resultats.map((p) => {
              const v = derniereVisite(carnet, p.id)
              const nb = visitesDeLaPersonne(carnet, p.id).length
              const st = STATUTS[p.statut] ?? STATUTS.rencontre
              return (
                <button key={p.id} className="ligne" onClick={() => onOuvrirPersonne(p.id)}>
                  <span className={p.statut === 'cours' ? 'ligne-pastille' : 'ligne-pastille or'}>
                    {p.nom.trim().charAt(0).toUpperCase() || '?'}
                  </span>
                  <span className="ligne-corps">
                    <span className="ligne-titre">{p.nom}</span>
                    <span className="ligne-sous">
                      {v?.sujet || p.adresse || 'Pas encore de visite notée'}
                    </span>
                    <span className="etiqs">
                      <span className={`etiq ${st.classe}`}>{st.nom}</span>
                      {nb > 0 && <span className="etiq">{nb} {nb > 1 ? 'visites' : 'visite'}</span>}
                    </span>
                  </span>
                  <span className="ligne-fin">
                    {v && <strong>{dateMoyenne(v.date)}</strong>}
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </Carte>
    </>
  )
}

/* ======================= La fiche ======================= */

function Fiche({
  personne, onOuvrirPersonne, onModifierPersonne, onOuvrirVisite,
}: Props & { personne: Personne }) {
  const { carnet, supprimerPersonne } = useCarnet()
  const visites = visitesDeLaPersonne(carnet, personne.id)
  const st = STATUTS[personne.statut] ?? STATUTS.rencontre

  async function supprimer() {
    const suite = visites.length ? ` et ses ${visites.length} visites` : ''
    if (!confirm(`Supprimer ${personne.nom}${suite} ?`)) return
    await supprimerPersonne(personne.id)
    onOuvrirPersonne(null)
  }

  return (
    <>
      <div className="actions-rangee">
        <button className="btn btn-fantome btn-sm" onClick={() => onOuvrirPersonne(null)}>
          <Ico nom="retour" /> Toutes les personnes
        </button>
      </div>

      <Carte>
        <div className="fiche-tete">
          <div className="fiche-init">{personne.nom.trim().charAt(0).toUpperCase() || '?'}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2>{personne.nom}</h2>
            <p className="fiche-meta">
              {personne.adresse || 'Adresse non renseignée'}
              {personne.telephone && ` · ${personne.telephone}`}
            </p>
            <div className="etiqs">
              <span className={`etiq ${st.classe}`}>{st.nom}</span>
              <span className="etiq">{visites.length} {visites.length > 1 ? 'visites' : 'visite'}</span>
            </div>
          </div>
          <button
            className="btn btn-fantome btn-icone" aria-label="Modifier"
            onClick={() => onModifierPersonne(personne)}
          >
            <Ico nom="crayon" />
          </button>
        </div>
        {personne.notes && (
          <div style={{ padding: '0 18px 16px' }}>
            <p className="note-aide">{personne.notes}</p>
          </div>
        )}
      </Carte>

      <Carte>
        <TeteCarte icone="livre" titre="Historique des visites">
          <button
            className="btn btn-contour btn-sm"
            onClick={() => onOuvrirVisite({ personne_id: personne.id })}
          >
            <Ico nom="plus" /> Visite
          </button>
        </TeteCarte>

        {visites.length === 0 ? (
          <Vide
            icone="livre"
            titre="Aucune visite notée."
            sous="Notez ce dont vous avez parlé pour reprendre la conversation là où elle s’est arrêtée."
          />
        ) : (
          <div className="chrono-visites">
            {visites.map((v) => (
              <div className="visite-bloc" key={v.id}>
                <div className="visite-date">
                  {maj(dateLongue(v.date))}{v.minutes > 0 && ` · ${duree(v.minutes)}`}
                </div>
                <div className="visite-sujet">{v.sujet || 'Visite'}</div>
                {v.notes && <div className="visite-detail">{v.notes}</div>}
                {v.publication && <div className="visite-detail">Laissé : {v.publication}</div>}
                {v.question && <div className="visite-detail">Question en suspens : {v.question}</div>}
                {v.prochaine_visite && (
                  <div className="etiqs">
                    <span className="etiq etiq-accent">
                      Revenir le {dateMoyenne(v.prochaine_visite)}
                      {v.prochaine_heure && ` à ${v.prochaine_heure}`}
                    </span>
                  </div>
                )}
                <div className="visite-actions">
                  <button className="btn btn-fantome btn-sm" onClick={() => onOuvrirVisite(v)}>
                    <Ico nom="crayon" /> Modifier
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Carte>

      <div className="actions-rangee no-print">
        <button className="btn btn-danger-doux btn-sm" onClick={supprimer}>
          <Ico nom="poubelle" /> Supprimer cette personne
        </button>
      </div>
    </>
  )
}
