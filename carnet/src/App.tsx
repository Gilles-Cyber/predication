import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { configurationManquante, sessionLocale, supabase } from './lib/supabase'
import { CarnetProvider } from './donnees/CarnetContext'
import { Application } from './composants/Application'
import { Connexion } from './composants/Connexion'
import { SpriteIcones, Ico } from './composants/Icones'
import { ToastProvider } from './composants/Toast'

export default function App() {
  return (
    <>
      <SpriteIcones />
      <ToastProvider>
        <Racine />
      </ToastProvider>
    </>
  )
}

function Racine() {
  const [session, setSession] = useState<Session | null>(null)
  const [locale, setLocale] = useState<{ id: string; email: string } | null>(null)
  const [pret, setPret] = useState(false)

  useEffect(() => {
    if (!supabase) { setPret(true); return }
    // Jeton expiré : Supabase retente le renouvellement une trentaine de
    // secondes avant d'abandonner. Sans réseau, on ne fait pas attendre :
    // passé ce délai, on ouvre le carnet gardé sur l'appareil (la vraie
    // session reprend d'elle-même, via l'abonnement ci-dessous, au retour du réseau).
    const delai = navigator.onLine ? 4000 : 400
    const tropLong = new Promise<'lent'>((ok) => setTimeout(() => ok('lent'), delai))
    void Promise.race([supabase.auth.getSession(), tropLong]).then((res) => {
      if (res === 'lent') {
        setLocale(sessionLocale())
      } else {
        setSession(res.data.session)
        if (!res.data.session && (!navigator.onLine || res.error?.name === 'AuthRetryableFetchError')) {
          setLocale(sessionLocale())
        }
      }
      setPret(true)
    })
    const { data: abonnement } = supabase.auth.onAuthStateChange((ev, s) => {
      setSession(s)
      if (s || ev === 'SIGNED_OUT') setLocale(null)
    })
    return () => abonnement.subscription.unsubscribe()
  }, [])

  const identite = session
    ? { id: session.user.id, email: session.user.email ?? '' }
    : locale

  if (configurationManquante) return <ConfigurationAFaire />

  if (!pret) {
    return (
      <div className="chargement">
        <div><div className="rouet" />Un instant…</div>
      </div>
    )
  }

  if (!identite) return <Connexion />

  return (
    <CarnetProvider userId={identite.id}>
      <Application email={identite.email} />
    </CarnetProvider>
  )
}

/** Affiché tant que .env.local n'existe pas : mieux qu'une page blanche. */
function ConfigurationAFaire() {
  return (
    <div className="ecran-accueil">
      <div className="panneau">
        <div className="panneau-marque">
          <Ico nom="livre" />
          <span>Mon carnet</span>
        </div>
        <h1>Il manque la clé du coffre</h1>
        <p className="panneau-intro">
          L’application ne sait pas encore à quel projet Supabase se connecter.
          Créez un fichier <code>.env.local</code> à la racine du dossier{' '}
          <code>carnet/</code>, avec ces deux lignes :
        </p>
        <pre
          style={{
            background: 'var(--surface-2)', padding: '14px 16px', borderRadius: 11,
            fontSize: 12.5, overflowX: 'auto', margin: 0, lineHeight: 1.7,
          }}
        >{`VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...`}</pre>
        <p className="panneau-intro">
          Les deux valeurs se trouvent dans Supabase, sous{' '}
          <strong>Project Settings → API</strong>. Relancez ensuite{' '}
          <code>npm run dev</code>.
        </p>
      </div>
    </div>
  )
}
