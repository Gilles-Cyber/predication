/** Active ou désactive les notifications de rappel sur cet appareil.
 *
 *  Le principe : un abonnement Web Push par appareil, enregistré dans
 *  push_subscriptions. Une fonction Supabase planifiée (voir
 *  supabase/functions/envoyer-rappels) parcourt les visites à venir et
 *  envoie une notification à tous les appareils abonnés du compte. */

import { client } from '../lib/supabase'

const cleVapidPublique = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

export type EtatRappels =
  | 'indisponible'      // ce navigateur ne sait pas faire de notifications push
  | 'non-configure'     // VITE_VAPID_PUBLIC_KEY absent de .env.local
  | 'refuse'            // la personne a refusé la permission
  | 'inactif'           // disponible, mais pas encore activé sur cet appareil
  | 'actif'

export function pushEstDisponible(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

/** Sur iPhone/iPad, les notifications web exigent l'installation de la
 *  page à l'écran d'accueil (iOS 16.4+) : Safari seul ne les permet pas. */
export function estIosSansInstallation(): boolean {
  const iOS = /iphone|ipad|ipod/i.test(navigator.userAgent)
  const autonome = window.matchMedia('(display-mode: standalone)').matches
    || (navigator as unknown as { standalone?: boolean }).standalone === true
  return iOS && !autonome
}

export async function etatActuel(): Promise<EtatRappels> {
  if (!pushEstDisponible()) return 'indisponible'
  if (!cleVapidPublique) return 'non-configure'
  if (Notification.permission === 'denied') return 'refuse'

  const enregistrement = await navigator.serviceWorker.getRegistration()
  const abonnement = await enregistrement?.pushManager.getSubscription()
  return abonnement ? 'actif' : 'inactif'
}

export async function activer(): Promise<{ ok: true } | { ok: false; motif: string }> {
  if (!pushEstDisponible()) return { ok: false, motif: 'Ce navigateur ne permet pas les notifications.' }
  if (!cleVapidPublique) return { ok: false, motif: 'Rappels non configurés (VITE_VAPID_PUBLIC_KEY manquant).' }

  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    return { ok: false, motif: 'Permission refusée. Autorisez les notifications dans les réglages du navigateur.' }
  }

  try {
    const enregistrement = await navigator.serviceWorker.register('/sw.js')
    await navigator.serviceWorker.ready

    let abonnement = await enregistrement.pushManager.getSubscription()
    if (!abonnement) {
      abonnement = await enregistrement.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: versUint8Array(cleVapidPublique),
      })
    }

    const json = abonnement.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } }
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
      return { ok: false, motif: 'Abonnement incomplet — réessayez.' }
    }

    const { error } = await client()
      .from('push_subscriptions')
      .upsert(
        { endpoint: json.endpoint, p256dh: json.keys.p256dh, auth_cle: json.keys.auth },
        { onConflict: 'endpoint' },
      )
    if (error) return { ok: false, motif: error.message }

    return { ok: true }
  } catch (err) {
    return { ok: false, motif: err instanceof Error ? err.message : String(err) }
  }
}

export async function desactiver(): Promise<void> {
  const enregistrement = await navigator.serviceWorker.getRegistration()
  const abonnement = await enregistrement?.pushManager.getSubscription()
  if (!abonnement) return

  const endpoint = abonnement.endpoint
  await abonnement.unsubscribe()
  await client().from('push_subscriptions').delete().eq('endpoint', endpoint)
}

function versUint8Array(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4))
    .replace(/-/g, '+')
    .replace(/_/g, '/')
  const brut = atob(base64)
  const octets = new Uint8Array(brut.length)
  for (let i = 0; i < brut.length; i++) octets[i] = brut.charCodeAt(i)
  return octets
}
