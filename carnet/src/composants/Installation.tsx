/** Inviter à installer l'application, sans jamais la rendre bizarre :
 *  une invitation discrète sur l'accueil (qu'on peut repousser), et dans
 *  Réglages seulement la mention « installée » quand l'application est
 *  ouverte comme telle — pas de bouton d'installation à cet endroit. */

import { useState, useSyncExternalStore } from 'react'
import {
  abonner, etatInstallation, installer, instantane, invitationReportee, reporterInvitation,
} from '../lib/installation'
import { Carte, TeteCarte } from './Briques'
import { Ico } from './Icones'
import { useToast } from './Toast'

const AVANTAGES = 'Elle s’ouvre en un appui, en plein écran, et fonctionne même sans réseau.'

function useInstallation() {
  // Relit l'état quand l'événement du navigateur arrive ou que l'app s'installe.
  useSyncExternalStore(abonner, instantane)
  const [occupe, setOccupe] = useState(false)
  const toast = useToast()

  async function lancer() {
    setOccupe(true)
    try {
      const r = await installer()
      if (r === 'accepte') toast('Installation en cours : cherchez l’icône « Carnet » sur votre écran d’accueil.')
    } finally {
      setOccupe(false)
    }
  }

  return { etat: etatInstallation(), occupe, lancer }
}

/** Réglages : rien tant que l'application n'est pas installée. */
export function MentionInstallee() {
  const { etat } = useInstallation()
  if (etat !== 'installee') return null

  return (
    <Carte>
      <TeteCarte icone="installer" titre="Application" />
      <div style={{ padding: '16px 18px' }}>
        <p className="rappel-etat rappel-etat--ok">
          <Ico nom="check" /> Installée sur cet appareil.
        </p>
      </div>
    </Carte>
  )
}

/** Sur l'accueil : une invitation qu'on peut repousser, jamais un blocage.
 *  Les explications sont ici même, quand le navigateur ne sait pas installer. */
export function InvitationInstallation({ masquee }: { masquee: boolean }) {
  const { etat, occupe, lancer } = useInstallation()

  if (masquee || invitationReportee()) return null
  if (etat !== 'installable' && etat !== 'ios' && etat !== 'navigateur-integre') return null

  const [titre, texte] =
    etat === 'ios'
      ? [
          'Installez le carnet sur votre iPhone',
          'Appuyez sur Partager (le carré avec une flèche), puis sur « Sur l’écran d’accueil ».',
        ]
      : etat === 'navigateur-integre'
        ? [
            'Ouvrez le carnet dans Chrome pour l’installer',
            'Ce navigateur intégré (WhatsApp, Facebook…) ne le permet pas : menu ⋮ → « Ouvrir dans Chrome ».',
          ]
        : ['Installez le carnet sur votre téléphone', AVANTAGES]

  return (
    <div className="invitation-installation no-print">
      <span className="invitation-icone"><Ico nom="installer" /></span>
      <div className="invitation-texte">
        <strong>{titre}</strong>
        <span>{texte}</span>
      </div>
      <div className="invitation-actions">
        {etat === 'installable' && (
          <button className="btn btn-plein btn-sm" onClick={lancer} disabled={occupe}>Installer</button>
        )}
        <button className="btn btn-fantome btn-sm" onClick={reporterInvitation}>
          {etat === 'installable' ? 'Plus tard' : 'Compris'}
        </button>
      </div>
    </div>
  )
}
