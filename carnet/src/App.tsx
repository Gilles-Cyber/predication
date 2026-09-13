import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { configurationManquante, supabase } from './lib/supabase'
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
  const [pret, setPret] = useState(false)

  useEffect(() => {
    if (!supabase) { setPret(true); return }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setPret(true)
    })
    const { data: abonnement } = supabase.auth.onAuthStateChange((_ev, s) => setSession(s))
    return () => abonnement.subscription.unsubscribe()
  }, [])

  if (configurationManquante) return <ConfigurationAFaire />

  if (!pret) {
    return (
      <div className="chargement">
        <div><div className="rouet" />Un instant…</div>
      </div>
    )
  }

  if (!session) return <Connexion />

  return (
    <CarnetProvider userId={session.user.id}>
      <Application email={session.user.email ?? ''} />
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
