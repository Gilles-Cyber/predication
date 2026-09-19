import { useEffect, useState } from 'react'
import { useCarnet } from '../donnees/CarnetContext'
import { Ico, type NomIcone } from './Icones'
import { Accueil } from '../vues/Accueil'
import { Journal } from '../vues/Journal'
import { Personnes } from '../vues/Personnes'
import { Rapport } from '../vues/Rapport'
import { Reglages } from '../vues/Reglages'
import { Compagnon } from '../vues/Compagnon'
import { ModaleSortie, type BrouillonSortie } from '../modales/ModaleSortie'
import { ModalePersonne } from '../modales/ModalePersonne'
import { ModaleVisite } from '../modales/ModaleVisite'
import { useToast } from './Toast'
import { aujourdhui, dateMoyenne, duree, pad } from '../lib/dates'
import { etatChrono, minutesSortie, remiseAZeroChrono } from '../lib/calculs'
import { ecrireNotes, lireNotes } from '../lib/notesSortie'
import { appliquerAccent, ecrireAccent, lireAccent, type AccentId } from '../lib/accents'
import type { Personne, Visite } from '../lib/types'

type Vue = 'accueil' | 'journal' | 'personnes' | 'rapport' | 'compagnon' | 'reglages'

const ONGLETS: { id: Vue; icone: NomIcone; nom: string; sur: string; titre: string }[] = [
  { id: 'accueil',   icone: 'accueil',   nom: 'Accueil',   sur: 'Bienvenue',      titre: 'Accueil' },
  { id: 'journal',   icone: 'journal',   nom: 'Journal',   sur: 'Mes sorties',    titre: 'Journal' },
  { id: 'personnes', icone: 'personnes', nom: 'Personnes', sur: 'Mon territoire', titre: 'Personnes' },
  { id: 'rapport',   icone: 'rapport',   nom: 'Rapport',   sur: 'À remettre',     titre: 'Rapport' },
  { id: 'compagnon', icone: 'compagnon', nom: 'Compagnon', sur: 'En direct',      titre: 'Compagnon' },
  { id: 'reglages',  icone: 'reglages',  nom: 'Réglages',  sur: 'Mon carnet',     titre: 'Réglages' },
]

export function Application({ email }: { email: string }) {
  const {
    carnet, etat, enLigne, enAttente, erreur, majProfil,
    enregistrerSortie, supprimerSortie,
    enregistrerPersonne, supprimerPersonne,
    enregistrerVisite, supprimerVisite, nouvelId,
  } = useCarnet()
  const toast = useToast()

  const [vue, setVue] = useState<Vue>('accueil')
  const [personneOuverte, setPersonneOuverte] = useState<string | null>(null)
  const [brouillonSortie, setBrouillonSortie] = useState<BrouillonSortie | null>(null)
  const [brouillonPersonne, setBrouillonPersonne] = useState<Partial<Personne> | null>(null)
  // Fiche ouverte depuis le chrono, devant une porte : on reste où l'on est.
  const [personneAlaPorte, setPersonneAlaPorte] = useState(false)
  const [brouillonVisite, setBrouillonVisite] = useState<Partial<Visite> | null>(null)
  const [accent, setAccent] = useState<AccentId>(() => lireAccent())

  const onglet = ONGLETS.find((o) => o.id === vue)!
  const chrono = etatChrono(carnet.profil, Date.now())

  /* Le thème choisi dans les réglages pilote la page entière. */
  useEffect(() => {
    const t = carnet.profil?.theme ?? 'auto'
    if (t === 'auto') document.documentElement.removeAttribute('data-theme-carnet')
    else document.documentElement.setAttribute('data-theme-carnet', t)
  }, [carnet.profil?.theme])

  /* La couleur d'accent (propre à cet appareil) suit aussi le thème effectif :
     un accent a un jeu de tons pour le fond clair, un autre pour le fond sombre. */
  useEffect(() => {
    const t = carnet.profil?.theme ?? 'auto'
    const mq = window.matchMedia('(prefers-color-scheme: dark)')

    function recalculer() {
      const sombreActif = t === 'sombre' || (t === 'auto' && mq.matches)
      appliquerAccent(accent, sombreActif)
    }
    recalculer()

    if (t === 'auto') {
      mq.addEventListener('change', recalculer)
      return () => mq.removeEventListener('change', recalculer)
    }
  }, [carnet.profil?.theme, accent])

  function changerAccent(id: AccentId) {
    setAccent(id)
    ecrireAccent(id)
  }

  function aller(v: Vue) {
    setVue(v)
    if (v !== 'personnes') setPersonneOuverte(null)
    window.scrollTo({ top: 0 })
  }

  if (etat === 'chargement') {
    return (
      <div className="chargement">
        <div>
          <div className="rouet" />
          Ouverture de votre carnet…
        </div>
      </div>
    )
  }

  return (
    <div className="app">
      <nav className="rail" aria-label="Navigation principale">
        <div className="rail-titre">
          <Ico nom="livre" />
          <span>Mon carnet</span>
        </div>
        {ONGLETS.map((o) => (
          <button
            key={o.id} className="rail-lien"
            aria-current={vue === o.id ? 'page' : undefined}
            onClick={() => aller(o.id)}
          >
            <Ico nom={o.icone} />
            <span>{o.nom}</span>
          </button>
        ))}
        <div className="rail-pied no-print">
          Vos données vous suivent d’un appareil à l’autre.
        </div>
      </nav>

      <div className="contenu">
        <header className="topbar no-print">
          <div className="topbar-txt">
            <p className="topbar-sur">{onglet.sur}</p>
            <h1 className="topbar-titre">{onglet.titre}</h1>
          </div>
          <div className="topbar-actions">
            {chrono && vue !== 'accueil' && (
              <button
                className={chrono.enPause ? 'chrono-pilule chrono-pilule--pause' : 'chrono-pilule'}
                onClick={() => aller('accueil')}
              >
                <span className="point" />
                {chrono.enPause && 'Pause · '}{duree(chrono.secondes / 60)}
              </button>
            )}
          </div>
        </header>

        <main>
          {(!enLigne || enAttente > 0 || erreur) && (
            <div className={erreur ? 'bandeau-synchro erreur' : 'bandeau-synchro'} style={{ marginBottom: 16 }}>
              <Ico nom="nuage" />
              <span>
                {erreur
                  ? erreur
                  : enAttente > 0
                    ? `${enAttente} ${enAttente > 1 ? 'modifications notées' : 'modification notée'} ici, en attente du réseau.`
                    : 'Hors connexion : vous pouvez continuer à noter, tout partira au retour du réseau.'}
              </span>
            </div>
          )}

          <div className="vue">
            {vue === 'accueil' && (
              <Accueil
                onOuvrirSortie={setBrouillonSortie}
                onOuvrirPersonne={(id) => { setPersonneOuverte(id); setVue('personnes') }}
                onAllerJournal={() => aller('journal')}
                onNouvellePersonne={() => {
                  setPersonneAlaPorte(true)
                  setBrouillonPersonne({ statut: 'visite' })
                }}
              />
            )}
            {vue === 'journal' && (
              <Journal onOuvrirSortie={setBrouillonSortie} onAllerRapport={() => aller('rapport')} />
            )}
            {vue === 'personnes' && (
              <Personnes
                personneOuverte={personneOuverte}
                onOuvrirPersonne={setPersonneOuverte}
                onModifierPersonne={setBrouillonPersonne}
                onOuvrirVisite={setBrouillonVisite}
              />
            )}
            {vue === 'rapport' && <Rapport />}
            {vue === 'compagnon' && carnet.profil && <Compagnon userId={carnet.profil.id} />}
            {vue === 'reglages' && (
              <Reglages email={email} accent={accent} onChangerAccent={changerAccent} />
            )}
          </div>
        </main>
      </div>

      <button
        className="fab no-print" aria-label="Noter une sortie"
        onClick={() => setBrouillonSortie({})}
      >
        <Ico nom="plus" />
      </button>

      <ModaleSortie
        ouverte={brouillonSortie !== null}
        depart={brouillonSortie}
        nouvelId={nouvelId}
        onFermer={() => setBrouillonSortie(null)}
        onEnregistrer={async (s) => {
          const depuisChrono = brouillonSortie?.depuisChrono
          setBrouillonSortie(null)
          await enregistrerSortie(s)
          if (depuisChrono && carnet.profil?.chrono_debut) {
            ecrireNotes(carnet.profil.id, carnet.profil.chrono_debut, [])
            void majProfil(remiseAZeroChrono(carnet.profil))
          }
          toast(`${duree(minutesSortie({ ...s, user_id: '' }))} enregistrées.`)
        }}
        onDemarrer={(debut, pauseMinutes) => {
          if (carnet.profil?.chrono_debut) {
            toast('Une sortie est déjà en cours : terminez-la ou annulez-la d’abord.')
            return
          }
          setBrouillonSortie(null)
          void majProfil({
            chrono_debut: debut.toISOString(),
            ...(pauseMinutes > 0 ? { chrono_pause_secondes: pauseMinutes * 60 } : {}),
          })
          toast(`Sortie commencée à ${pad(debut.getHours())}:${pad(debut.getMinutes())}.`)
          aller('accueil')
        }}
        onSupprimer={async (id) => {
          if (!confirm('Supprimer cette sortie ?')) return
          setBrouillonSortie(null)
          await supprimerSortie(id)
          toast('Sortie supprimée.')
        }}
      />

      <ModalePersonne
        ouverte={brouillonPersonne !== null}
        depart={brouillonPersonne}
        nouvelId={nouvelId}
        onFermer={() => { setBrouillonPersonne(null); setPersonneAlaPorte(false) }}
        onEnregistrer={async (p, retour) => {
          const nouvelle = !brouillonPersonne?.id
          const alaPorte = personneAlaPorte
          setBrouillonPersonne(null)
          setPersonneAlaPorte(false)
          await enregistrerPersonne(p)

          // Un retour prévu = une première visite notée, qui porte la date
          // (et l'heure) du prochain passage : c'est elle que « À revoir » et
          // les rappels lisent. Enregistrée après la fiche : l'ordre compte.
          if (nouvelle && retour) {
            await enregistrerVisite({
              id: nouvelId(),
              personne_id: p.id,
              date: aujourdhui(),
              minutes: 0,
              sujet: 'Première rencontre',
              publication: '',
              question: '',
              prochaine_visite: retour.date,
              prochaine_heure: retour.heure || null,
              notes: '',
            })
          }

          // Pendant une sortie, la rencontre s'ajoute aux notes de la sortie.
          const profil = carnet.profil
          if (nouvelle && profil?.chrono_debut) {
            const suite = retour
              ? ` — à revoir le ${dateMoyenne(retour.date)}${retour.heure ? ` à ${retour.heure}` : ''}`
              : ''
            ecrireNotes(profil.id, profil.chrono_debut, [
              ...lireNotes(profil.id, profil.chrono_debut),
              { t: Date.now(), texte: `Nouvelle personne : ${p.nom}${p.adresse ? ` (${p.adresse})` : ''}${suite}` },
            ])
          }

          // À la porte, on reste sur l'écran du chrono ; sinon on ouvre la fiche.
          if (nouvelle && !alaPorte) { setPersonneOuverte(p.id); setVue('personnes') }
          toast(
            retour
              ? `${p.nom} enregistré(e) — retour prévu le ${dateMoyenne(retour.date)}${retour.heure ? ` à ${retour.heure}` : ''}.`
              : 'Fiche enregistrée.',
          )
        }}
        onSupprimer={async (id) => {
          if (!confirm('Supprimer cette personne et ses visites ?')) return
          setBrouillonPersonne(null)
          setPersonneOuverte(null)
          await supprimerPersonne(id)
          toast('Personne supprimée.')
        }}
      />

      <ModaleVisite
        ouverte={brouillonVisite !== null}
        depart={brouillonVisite}
        personnes={carnet.personnes}
        nouvelId={nouvelId}
        onFermer={() => setBrouillonVisite(null)}
        onEnregistrer={async (v) => {
          const premiere = brouillonVisite?.id === undefined
          setBrouillonVisite(null)
          await enregistrerVisite(v)
          // Une deuxième rencontre n'est plus une « première rencontre ».
          const p = carnet.personnes.find((x) => x.id === v.personne_id)
          const dejaVue = carnet.visites.filter((x) => x.personne_id === v.personne_id).length
          if (premiere && p && p.statut === 'rencontre' && dejaVue >= 1) {
            await enregistrerPersonne({ ...p, statut: 'visite' })
          }
          toast('Visite enregistrée.')
        }}
        onSupprimer={async (id) => {
          if (!confirm('Supprimer cette visite ?')) return
          setBrouillonVisite(null)
          await supprimerVisite(id)
          toast('Visite supprimée.')
        }}
      />
    </div>
  )
}
