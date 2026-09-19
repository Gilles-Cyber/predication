/** Installation de l'application sur l'écran d'accueil (PWA).
 *
 *  Chrome, Edge et Samsung Internet proposent l'installation par un
 *  événement (« beforeinstallprompt ») qu'il faut attraper dès le
 *  chargement, puis garder pour le déclencher quand la personne appuie sur
 *  un bouton. Safari (iPhone/iPad) n'a rien de tel : seule une explication
 *  peut guider. Ce fichier rassemble les deux cas. */

export type EtatInstallation =
  | 'installee'            // déjà ouverte comme une application
  | 'installable'          // le navigateur accepte d'installer sur simple appui
  | 'ios'                  // Safari : à faire à la main via « Partager »
  | 'navigateur-integre'   // ouverte dans WhatsApp, Facebook… : installation impossible
  | 'manuel'               // le reste : le menu du navigateur

type EvenementInstallation = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let differe: EvenementInstallation | null = null
let installeeDepuisLeDebut = false
let version = 0
const abonnes = new Set<() => void>()

function notifier() {
  version++
  abonnes.forEach((f) => f())
}

/** À appeler une seule fois, avant l'affichage : l'événement peut arriver
 *  très tôt, avant que la moindre vue ne soit montée. */
export function initInstallation() {
  window.addEventListener('beforeinstallprompt', (ev) => {
    ev.preventDefault() // on proposera nous-mêmes, au bon endroit
    differe = ev as EvenementInstallation
    notifier()
  })
  window.addEventListener('appinstalled', () => {
    differe = null
    installeeDepuisLeDebut = true
    notifier()
  })
}

export function abonner(f: () => void): () => void {
  abonnes.add(f)
  return () => { abonnes.delete(f) }
}
export const instantane = () => version

function ouverteCommeApplication(): boolean {
  if (installeeDepuisLeDebut) return true
  const modes = ['standalone', 'fullscreen', 'minimal-ui']
  if (modes.some((m) => window.matchMedia(`(display-mode: ${m})`).matches)) return true
  return (navigator as unknown as { standalone?: boolean }).standalone === true
}

/** Le navigateur intégré d'une autre application (WhatsApp, Facebook,
 *  Instagram…) ressemble à Chrome mais ne sait pas installer. */
function navigateurIntegre(ua: string): boolean {
  return /; wv\)|FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|Snapchat|TikTok|musical_ly|Twitter/i.test(ua)
}

function estIos(ua: string): boolean {
  // Un iPad récent se présente comme un Mac : on le reconnaît à son écran tactile.
  return /iphone|ipad|ipod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)
}

export function etatInstallation(): EtatInstallation {
  if (ouverteCommeApplication()) return 'installee'
  const ua = navigator.userAgent
  if (navigateurIntegre(ua)) return 'navigateur-integre'
  if (differe) return 'installable'
  if (estIos(ua)) return 'ios'
  return 'manuel'
}

/** Ouvre la fenêtre d'installation du navigateur. L'événement ne sert
 *  qu'une fois : après un refus, le navigateur en renverra un plus tard. */
export async function installer(): Promise<'accepte' | 'refuse' | 'indisponible'> {
  const ev = differe
  if (!ev) return 'indisponible'
  differe = null
  notifier()
  await ev.prompt()
  const { outcome } = await ev.userChoice
  return outcome === 'accepted' ? 'accepte' : 'refuse'
}

/* ---- « Plus tard » : on n'insiste pas à chaque ouverture ---- */

const cleReport = 'carnet:installation:reporteLe'
const DELAI_REPORT_MS = 14 * 24 * 3600 * 1000

export function invitationReportee(): boolean {
  try {
    const t = Number(localStorage.getItem(cleReport))
    return t > 0 && Date.now() - t < DELAI_REPORT_MS
  } catch {
    return false
  }
}

export function reporterInvitation(): void {
  try { localStorage.setItem(cleReport, String(Date.now())) } catch { /* tant pis */ }
  notifier()
}
