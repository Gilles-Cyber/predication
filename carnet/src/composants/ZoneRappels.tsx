/** L'état des rappels et le moyen de les activer, affichés là où on
 *  planifie un rendez-vous : activer les notifications ne doit pas être
 *  une case cachée dans les réglages.
 *
 *  Tout est écrit dans la zone elle-même (pas de message flottant) : elle
 *  sert aussi à l'intérieur d'une fenêtre de saisie, où un message flottant
 *  passerait derrière. */

import { useEffect, useState } from 'react'
import * as Rappels from '../notifications/rappels'
import { Ico } from './Icones'

export const LIBELLES_ETAT: Record<Rappels.EtatRappels, string> = {
  indisponible: 'Ce navigateur ne permet pas les notifications.',
  'non-configure': 'Rappels non configurés sur ce déploiement.',
  refuse: 'Permission refusée — à autoriser dans les réglages du navigateur.',
  inactif: 'Pas encore activés sur cet appareil.',
  actif: 'Activés sur cet appareil.',
}

export function useRappels() {
  const [etat, setEtat] = useState<Rappels.EtatRappels | 'verification'>('verification')
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  useEffect(() => { void Rappels.etatActuel().then(setEtat) }, [])

  async function activer(): Promise<boolean> {
    setOccupe(true)
    setErreur(null)
    try {
      const r = await Rappels.activer()
      if (r.ok) setEtat('actif')
      else { setErreur(r.motif); setEtat(await Rappels.etatActuel()) }
      return r.ok
    } finally {
      setOccupe(false)
    }
  }

  async function desactiver(): Promise<void> {
    setOccupe(true)
    setErreur(null)
    try {
      await Rappels.desactiver()
      setEtat('inactif')
    } finally {
      setOccupe(false)
    }
  }

  return { etat, occupe, erreur, activer, desactiver }
}

export function ZoneRappels({ pour }: { pour: 'rendez-vous' | 'accueil' }) {
  const { etat, occupe, erreur, activer } = useRappels()
  const cible = pour === 'rendez-vous' ? 'ce rendez-vous' : 'chaque rendez-vous'

  if (etat === 'verification') return null

  if (etat === 'actif') {
    return (
      <p className="rappel-etat rappel-etat--ok">
        <Ico nom="check" /> Rappels activés sur cet appareil : vous serez prévenu(e) avant {cible}.
      </p>
    )
  }

  if (etat === 'inactif') {
    const ios = Rappels.estIosSansInstallation()
    return (
      <div className="rappel-etat rappel-etat--action">
        <p>
          <Ico nom="cloche" /> Les rappels sont désactivés : vous ne serez pas prévenu(e) avant {cible}.
        </p>
        {ios ? (
          <p className="message message-info">
            Sur iPhone ou iPad, ajoutez d’abord cette page à l’écran d’accueil (Partager →
            Sur l’écran d’accueil), puis rouvrez l’application depuis cette icône pour
            pouvoir activer les rappels.
          </p>
        ) : (
          <button type="button" className="btn btn-plein btn-sm" onClick={activer} disabled={occupe}>
            <Ico nom="cloche" /> {occupe ? 'Activation…' : 'Activer les rappels'}
          </button>
        )}
        {erreur && <p className="message message-erreur">{erreur}</p>}
      </div>
    )
  }

  const explication =
    etat === 'non-configure'
      ? 'Les rappels ne sont pas encore en service sur cette installation : le rendez-vous est bien noté, mais aucune notification ne partira.'
      : etat === 'refuse'
        ? 'Les notifications sont bloquées : autorisez-les dans les réglages du navigateur pour être prévenu(e).'
        : LIBELLES_ETAT[etat]
  return (
    <p className="rappel-etat rappel-etat--indispo">
      <Ico nom="cloche" /> {explication}
    </p>
  )
}
