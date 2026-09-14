import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useCarnet, nouvelId } from '../donnees/CarnetContext'
import { ChampNombre, ChampTexte } from '../composants/ChampDiffere'
import { useToast } from '../composants/Toast'
import { Ico } from '../composants/Icones'
import { Carte, TeteCarte, Vide } from '../composants/Briques'
import { SERVICES, type ServiceId } from '../lib/constantes'
import { aujourdhui, dateLongue } from '../lib/dates'
import { client } from '../lib/supabase'
import { ACCENTS, type AccentId } from '../lib/accents'
import type { CompteAdmin, Personne, Profil, Rapport, Sortie, Visite } from '../lib/types'
import * as Rappels from '../notifications/rappels'

type Props = {
  email: string
  accent: AccentId
  onChangerAccent: (id: AccentId) => void
}

export function Reglages({ email, accent, onChangerAccent }: Props) {
  const {
    carnet, majProfil, enregistrerSortie, enregistrerPersonne,
    enregistrerVisite, enregistrerRapport, rafraichir,
  } = useCarnet()
  const toast = useToast()
  const fichier = useRef<HTMLInputElement>(null)
  const [importEnCours, setImportEnCours] = useState(false)

  const profil = carnet.profil
  const service: ServiceId = profil?.service ?? 'proclamateur'

  /* Chaque champ s'enregistre tout seul en le quittant — pas de bouton
     « Enregistrer » à chercher — mais il faut que ça se voie. */
  async function sauverProfil(patch: Partial<Profil>) {
    try {
      await majProfil(patch)
      toast('Enregistré.')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Enregistrement impossible.')
    }
  }

  function exporter() {
    const contenu = JSON.stringify({ version: 2, ...carnet }, null, 2)
    const nom = `carnet-predication-${aujourdhui()}.json`
    const blob = new Blob([contenu], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = nom
    document.body.appendChild(a)
    a.click()
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 500)
    toast(`Sauvegarde enregistrée : ${nom}`)
  }

  async function importer(ev: ChangeEvent<HTMLInputElement>) {
    const f = ev.target.files?.[0]
    ev.target.value = ''
    if (!f) return
    setImportEnCours(true)
    try {
      const brut = JSON.parse(await f.text())
      const compte = await verserDansLeCarnet(brut, {
        enregistrerSortie, enregistrerPersonne, enregistrerVisite, enregistrerRapport, majProfil,
      })
      await rafraichir()
      toast(`Import terminé : ${compte.sorties} sorties, ${compte.personnes} personnes, ${compte.visites} visites.`)
    } catch (err) {
      console.error(err)
      toast('Ce fichier n’est pas une sauvegarde exploitable.')
    } finally {
      setImportEnCours(false)
    }
  }

  async function seDeconnecter() {
    if (!confirm('Se déconnecter de ce carnet ?')) return
    // Sur un appareil partagé, la personne suivante qui se connecte ne doit
    // pas hériter des rappels de celle qui vient de se déconnecter.
    try { await Rappels.desactiver() } catch { /* tant pis, la déconnexion continue */ }
    await client().auth.signOut()
  }

  return (
    <>
      <Carte>
        <TeteCarte icone="personnes" titre="Mon profil" />
        <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <label className="champ">
            <span>Nom (apparaît sur le rapport)</span>
            <ChampTexte
              valeur={profil?.nom ?? ''} placeholder="Votre nom"
              onValider={(v) => void sauverProfil({ nom: v })}
            />
          </label>

          <label className="champ">
            <span>Numéro WhatsApp</span>
            <ChampTexte
              valeur={profil?.whatsapp ?? ''} placeholder="Facultatif — +237 6 12 34 56 78"
              onValider={(v) => void sauverProfil({ whatsapp: v })}
            />
          </label>

          <label className="champ">
            <span>Situation dans le service</span>
            <select
              value={service}
              onChange={(e) => void sauverProfil({ service: e.target.value as ServiceId })}
            >
              {Object.entries(SERVICES).map(([id, s]) => (
                <option key={id} value={id}>{s.nom}</option>
              ))}
            </select>
          </label>

          <label className="champ">
            <span>Objectif d’heures par mois</span>
            <ChampNombre
              valeur={profil?.objectif_heures ?? null}
              placeholder={`${SERVICES[service].objectif} (par défaut)`}
              onValider={(v) => void sauverProfil({ objectif_heures: v })}
            />
          </label>

          <p className="note-aide">
            Laissez vide pour utiliser l’objectif habituel de votre situation.
            Mettez 0 pour ne pas afficher de jauge.
          </p>
        </div>
      </Carte>

      <Carte>
        <TeteCarte icone="reglages" titre="Apparence" />
        <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="puces">
            {([['auto', 'Automatique'], ['clair', 'Clair'], ['sombre', 'Sombre']] as const).map(
              ([id, nom]) => (
                <button
                  key={id} className="puce"
                  aria-pressed={(profil?.theme ?? 'auto') === id}
                  onClick={() => void sauverProfil({ theme: id })}
                >
                  {nom}
                </button>
              ),
            )}
          </div>

          <div>
            <div className="pastilles-accent">
              {Object.entries(ACCENTS).map(([id, p]) => (
                <button
                  key={id} className="pastille-accent" aria-pressed={accent === id}
                  style={{ background: p.swatch }} aria-label={`Accent ${p.nom}`}
                  title={p.nom}
                  onClick={() => onChangerAccent(id as AccentId)}
                >
                  {accent === id && <Ico nom="check" />}
                </button>
              ))}
            </div>
            <p className="note-aide" style={{ marginTop: 10 }}>
              La couleur reste propre à cet appareil : elle ne suit pas d’un téléphone à l’autre.
            </p>
          </div>
        </div>
      </Carte>

      <Carte>
        <TeteCarte icone="rapport" titre="Sauvegarde" />
        <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <p className="note-aide">
            Vos données sont enregistrées sur le serveur : vous les retrouvez sur tous vos
            appareils, et rien n’est perdu si ce téléphone est effacé. Une sauvegarde dans
            un fichier reste utile pour garder une copie chez vous.
          </p>
          <div className="actions-rangee">
            <button className="btn btn-plein" onClick={exporter}>
              Enregistrer une sauvegarde
            </button>
            <button
              className="btn btn-contour" disabled={importEnCours}
              onClick={() => fichier.current?.click()}
            >
              {importEnCours ? 'Import en cours…' : 'Importer un fichier'}
            </button>
          </div>
          <p style={{ fontSize: 12.5, color: 'var(--encre-doux)' }}>
            {carnet.sorties.length} sorties · {carnet.personnes.length} personnes ·{' '}
            {carnet.visites.length} visites
          </p>
          <p style={{ fontSize: 12.5, color: 'var(--encre-doux)' }}>
            L’import accepte aussi une sauvegarde de l’ancien carnet : les données s’ajoutent
            à celles déjà présentes.
          </p>
          <input
            ref={fichier} type="file" accept="application/json,.json"
            hidden onChange={importer}
          />
        </div>
      </Carte>

      <CarteRappels />

      <Carte>
        <TeteCarte icone="sortie" titre="Compte" />
        <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p style={{ fontSize: 13.5, color: 'var(--encre-doux)' }}>
            Connecté avec <strong style={{ color: 'var(--encre)' }}>{email}</strong>.
          </p>
          <div>
            <button className="btn btn-contour" onClick={seDeconnecter}>Se déconnecter</button>
          </div>
        </div>
      </Carte>

      {profil?.is_admin && <CarteAdministration />}

      <p style={{ fontSize: 12.5, color: 'var(--encre-doux)', textAlign: 'center', padding: '4px 10px 10px' }}>
        Carnet de prédication — vos données n’appartiennent qu’à vous.
      </p>
    </>
  )
}

/* ------------------------------------------------------------------ */

const LIBELLES_ETAT: Record<Rappels.EtatRappels, string> = {
  indisponible: 'Ce navigateur ne permet pas les notifications.',
  'non-configure': 'Rappels non configurés sur ce déploiement.',
  refuse: 'Permission refusée — à autoriser dans les réglages du navigateur.',
  inactif: 'Pas encore activés sur cet appareil.',
  actif: 'Activés sur cet appareil.',
}

function CarteRappels() {
  const toast = useToast()
  const [etat, setEtat] = useState<Rappels.EtatRappels | 'verification'>('verification')
  const [occupe, setOccupe] = useState(false)

  useEffect(() => { void Rappels.etatActuel().then(setEtat) }, [])

  async function basculer() {
    setOccupe(true)
    try {
      if (etat === 'actif') {
        await Rappels.desactiver()
        setEtat('inactif')
        toast('Rappels désactivés sur cet appareil.')
      } else {
        const resultat = await Rappels.activer()
        if (resultat.ok) {
          setEtat('actif')
          toast('Rappels activés : vous recevrez une notification avant chaque visite prévue.')
        } else {
          toast(resultat.motif)
        }
      }
    } finally {
      setOccupe(false)
    }
  }

  const actionnable = etat === 'actif' || etat === 'inactif'

  return (
    <Carte>
      <TeteCarte icone="cloche" titre="Rappels de visite" />
      <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <p className="note-aide">
          Une notification arrive sur cet appareil avant chaque visite dont vous avez noté
          la date et l’heure — par exemple « Dimanche à 15h00, chez Joëlle. ». Sans heure
          précisée, le rappel arrive le matin même.
        </p>

        {Rappels.estIosSansInstallation() && (
          <p className="message message-info">
            Sur iPhone ou iPad, les notifications demandent d’abord d’ajouter cette page à
            l’écran d’accueil (bouton Partager → Sur l’écran d’accueil), puis de rouvrir
            l’application depuis cette icône.
          </p>
        )}

        <label className="bascule">
          <input
            type="checkbox" checked={etat === 'actif'} disabled={!actionnable || occupe}
            onChange={basculer}
          />
          <span className="bascule-txt">
            Recevoir un rappel avant chaque visite
            <small>{etat === 'verification' ? 'Vérification…' : LIBELLES_ETAT[etat]}</small>
          </span>
        </label>
      </div>
    </Carte>
  )
}

function CarteAdministration() {
  const [comptes, setComptes] = useState<CompteAdmin[] | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)

  useEffect(() => {
    let vivant = true
    client()
      .rpc('lister_comptes')
      .then(({ data, error }) => {
        if (!vivant) return
        if (error) setErreur(error.message)
        else setComptes((data ?? []) as CompteAdmin[])
      })
    return () => { vivant = false }
  }, [])

  return (
    <Carte>
      <TeteCarte icone="personnes" titre="Administration" />
      <div style={{ padding: '0 0 8px' }}>
        <p className="note-aide" style={{ margin: '0 18px 12px' }}>
          Les adresses inscrites, sans jamais accéder au contenu de leur carnet.
        </p>
        {erreur && <p className="message message-erreur" style={{ margin: '0 18px 12px' }}>{erreur}</p>}
        {comptes && comptes.length === 0 && (
          <Vide icone="personnes" titre="Aucun autre compte inscrit pour l’instant." />
        )}
        {comptes && comptes.length > 0 && (
          <div className="liste">
            {comptes.map((c) => (
              <div className="ligne" key={c.id} style={{ cursor: 'default' }}>
                <span className="ligne-pastille">{(c.nom || c.email).trim().charAt(0).toUpperCase()}</span>
                <span className="ligne-corps">
                  <span className="ligne-titre">{c.nom || c.email}</span>
                  <span className="ligne-sous">{c.email}</span>
                  {c.whatsapp && (
                    <span className="etiqs">
                      <a
                        className="etiq etiq-accent" href={`https://wa.me/${c.whatsapp.replace(/\D/g, '')}`}
                        target="_blank" rel="noreferrer"
                      >
                        <Ico nom="partager" /> WhatsApp
                      </a>
                    </span>
                  )}
                </span>
                <span className="ligne-fin">Inscrit le<br />{dateLongue(c.cree_le.slice(0, 10))}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </Carte>
  )
}

/* ------------------------------------------------------------------ */

type Verseurs = {
  enregistrerSortie: (s: Omit<Sortie, 'user_id'>) => Promise<void>
  enregistrerPersonne: (p: Omit<Personne, 'user_id'>) => Promise<void>
  enregistrerVisite: (v: Omit<Visite, 'user_id'>) => Promise<void>
  enregistrerRapport: (mois: string, patch: Partial<Rapport>) => Promise<void>
  majProfil: (patch: Partial<Profil>) => Promise<void>
}

/** Accepte la sauvegarde de l'ancien carnet (version 1, clés françaises
 *  abrégées) comme celle de la version actuelle. Les identifiants de
 *  l'ancien format ne sont pas des UUID : on en attribue de nouveaux et
 *  on reporte la correspondance sur les visites. */
async function verserDansLeCarnet(brut: unknown, v: Verseurs) {
  const d = brut as Record<string, any>
  const compte = { sorties: 0, personnes: 0, visites: 0 }
  if (!d || typeof d !== 'object') throw new Error('format')

  const ancien = Array.isArray(d.sessions)
  const sorties = ancien ? d.sessions : d.sorties
  const personnes = ancien ? d.contacts : d.personnes
  const visites = d.visites ?? []
  if (!Array.isArray(sorties) && !Array.isArray(personnes)) throw new Error('format')

  if (d.profil) {
    await v.majProfil({
      nom: d.profil.nom ?? '',
      service: d.profil.service ?? d.profil.type ?? 'proclamateur',
      objectif_heures: d.profil.objectif_heures ?? d.profil.objectif ?? null,
    })
  }

  const correspondance = new Map<string, string>()

  for (const p of personnes ?? []) {
    const id = nouvelId()
    correspondance.set(p.id, id)
    await v.enregistrerPersonne({
      id,
      nom: p.nom ?? 'Sans nom',
      adresse: p.adresse ?? '',
      telephone: p.telephone ?? p.tel ?? '',
      statut: p.statut ?? 'rencontre',
      notes: p.notes ?? '',
    })
    compte.personnes++
  }

  for (const s of sorties ?? []) {
    await v.enregistrerSortie({
      id: nouvelId(),
      date: s.date,
      heure_debut: (s.heure_debut ?? s.debut ?? '').slice(0, 5),
      heure_fin: (s.heure_fin ?? s.fin ?? '').slice(0, 5),
      pause_minutes: Number(s.pause_minutes ?? s.pause ?? 0) || 0,
      formes: Array.isArray(s.formes) ? s.formes : [],
      note: s.note ?? '',
    })
    compte.sorties++
  }

  for (const vi of visites) {
    const ancienneCle = vi.personne_id ?? vi.contactId
    const personneId = correspondance.get(ancienneCle) ?? ancienneCle
    if (!personneId) continue
    await v.enregistrerVisite({
      id: nouvelId(),
      personne_id: personneId,
      date: vi.date,
      minutes: Number(vi.minutes) || 0,
      sujet: vi.sujet ?? '',
      publication: vi.publication ?? '',
      question: vi.question ?? '',
      prochaine_visite: vi.prochaine_visite ?? vi.prochaine ?? null,
      prochaine_heure: (vi.prochaine_heure ?? vi.prochaineHeure ?? null) || null,
      notes: vi.notes ?? '',
    })
    compte.visites++
  }

  // Les rapports de l'ancien format sont un objet indexé par mois.
  const rapports = d.rapports
  if (rapports && !Array.isArray(rapports)) {
    for (const [mois, r] of Object.entries(rapports as Record<string, any>)) {
      await v.enregistrerRapport(mois, {
        heures: r.heures === '' || r.heures == null ? null : Number(r.heures),
        cours: r.cours === '' || r.cours == null ? null : Number(r.cours),
        remarques: r.remarques ?? '',
        envoye: Boolean(r.envoye),
        envoye_le: r.envoye_le ?? r.envoyeLe ?? null,
      })
    }
  } else if (Array.isArray(rapports)) {
    for (const r of rapports) {
      await v.enregistrerRapport(r.mois, {
        heures: r.heures ?? null,
        cours: r.cours ?? null,
        remarques: r.remarques ?? '',
        envoye: Boolean(r.envoye),
        envoye_le: r.envoye_le ?? null,
      })
    }
  }

  return compte
}
