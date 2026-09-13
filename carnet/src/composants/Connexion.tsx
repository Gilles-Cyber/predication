import { useState, type FormEvent } from 'react'
import { client } from '../lib/supabase'
import { Ico } from './Icones'

type Mode = 'connexion' | 'inscription'

export function Connexion() {
  const [mode, setMode] = useState<Mode>('connexion')
  const [email, setEmail] = useState('')
  const [motDePasse, setMotDePasse] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [info, setInfo] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)

  async function envoyer(ev: FormEvent) {
    ev.preventDefault()
    setOccupe(true)
    setErreur(null)
    setInfo(null)
    try {
      const sb = client()
      if (mode === 'inscription') {
        const { data, error } = await sb.auth.signUp({ email, password: motDePasse })
        if (error) throw error
        if (data.session) return               // Connexion immédiate.
        setInfo("Compte créé. Ouvrez le message de confirmation envoyé à " + email + ", puis revenez vous connecter.")
        setMode('connexion')
      } else {
        const { error } = await sb.auth.signInWithPassword({ email, password: motDePasse })
        if (error) throw error
      }
    } catch (err) {
      setErreur(traduire((err as { message?: string })?.message ?? String(err)))
    } finally {
      setOccupe(false)
    }
  }

  async function motDePasseOublie() {
    if (!email) {
      setErreur('Indiquez d’abord votre adresse e-mail, puis recommencez.')
      return
    }
    setOccupe(true)
    setErreur(null)
    try {
      const { error } = await client().auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin,
      })
      if (error) throw error
      setInfo(`Un lien de réinitialisation a été envoyé à ${email}.`)
    } catch (err) {
      setErreur(traduire((err as { message?: string })?.message ?? String(err)))
    } finally {
      setOccupe(false)
    }
  }

  return (
    <div className="ecran-accueil">
      <div className="panneau">
        <div className="panneau-marque">
          <Ico nom="livre" />
          <span>Mon carnet</span>
        </div>

        <div>
          <h1>Carnet de prédication</h1>
          <p className="panneau-intro">
            Vos heures, vos jours de service et les personnes rencontrées, gardés au même
            endroit et retrouvés sur tous vos appareils. Votre carnet n’est visible que
            de vous.
          </p>
        </div>

        <div className="bascule-mode" role="group" aria-label="Connexion ou inscription">
          <button type="button" aria-pressed={mode === 'connexion'} onClick={() => setMode('connexion')}>
            J’ai déjà un compte
          </button>
          <button type="button" aria-pressed={mode === 'inscription'} onClick={() => setMode('inscription')}>
            Créer un compte
          </button>
        </div>

        <form onSubmit={envoyer}>
          <label className="champ">
            <span>Adresse e-mail</span>
            <input
              type="email" name="email" autoComplete="email" required
              value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="vous@exemple.com"
            />
          </label>
          <label className="champ">
            <span>Mot de passe</span>
            <input
              type="password" name="password" required minLength={8}
              autoComplete={mode === 'inscription' ? 'new-password' : 'current-password'}
              value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)}
              placeholder={mode === 'inscription' ? '8 caractères au minimum' : ''}
            />
          </label>

          {erreur && <p className="message message-erreur">{erreur}</p>}
          {info && <p className="message message-info">{info}</p>}

          <button className="btn btn-plein" type="submit" disabled={occupe}>
            {occupe ? 'Un instant…' : mode === 'inscription' ? 'Créer mon carnet' : 'Ouvrir mon carnet'}
          </button>
        </form>

        {mode === 'connexion' && (
          <button type="button" className="lien-nu" onClick={motDePasseOublie} disabled={occupe}>
            Mot de passe oublié
          </button>
        )}
      </div>
    </div>
  )
}

/** Les messages de Supabase sont en anglais : on rend les plus courants. */
function traduire(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('invalid login credentials')) return 'Adresse e-mail ou mot de passe incorrect.'
  if (m.includes('email not confirmed')) return 'Adresse pas encore confirmée : ouvrez le message reçu par e-mail.'
  if (m.includes('user already registered')) return 'Un compte existe déjà avec cette adresse. Choisissez « J’ai déjà un compte ».'
  if (m.includes('password should be at least')) return 'Le mot de passe doit faire au moins 8 caractères.'
  if (m.includes('rate limit') || m.includes('too many')) return 'Trop de tentatives. Patientez quelques minutes.'
  if (m.includes('failed to fetch')) return 'Pas de connexion au serveur. Vérifiez votre réseau.'
  return message
}
