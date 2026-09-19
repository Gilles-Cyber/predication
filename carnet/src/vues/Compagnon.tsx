/** Trouver un compagnon de sortie.
 *
 *  Volontairement différent du reste de l'application : ce qu'on coche
 *  ici (« je suis libre ») est vu par tous les comptes connectés, en
 *  direct — c'est le principe même de l'écran, pas une exception à la
 *  confidentialité du carnet, qui lui reste strictement privé. */

import { useEffect, useState } from 'react'
import { useCarnet } from '../donnees/CarnetContext'
import { useToast } from '../composants/Toast'
import { Ico } from '../composants/Icones'
import { Carte, TeteCarte, Vide } from '../composants/Briques'
import { ChampTexte } from '../composants/ChampDiffere'
import { client } from '../lib/supabase'
import { duree } from '../lib/dates'
import type { Disponibilite } from '../lib/types'

function messageErreurTable(erreur: string): string {
  if (erreur.includes('does not exist') || erreur.includes('schema cache')) {
    return 'Cette fonctionnalité n’est pas encore activée sur la base (voir supabase/004_compagnon.sql).'
  }
  if (!navigator.onLine || /failed to fetch|networkerror|load failed/i.test(erreur)) {
    return 'Pas de connexion : ce tableau partagé a besoin du réseau. Le reste du carnet fonctionne normalement.'
  }
  return erreur
}

const FENETRE_MS = 24 * 3600 * 1000 // au-delà, un « je suis libre » oublié ne s'affiche plus

export function Compagnon({ userId }: { userId: string }) {
  const { carnet } = useCarnet()
  const toast = useToast()
  const [lignes, setLignes] = useState<Disponibilite[] | null>(null)
  const [erreurChargement, setErreurChargement] = useState<string | null>(null)
  const [creneau, setCreneau] = useState('')
  const [occupe, setOccupe] = useState(false)

  const profil = carnet.profil
  const whatsappManquant = !profil?.whatsapp

  async function charger() {
    const { data, error } = await client()
      .from('disponibilites')
      .select('*')
      .order('maj_le', { ascending: false })
    if (error) setErreurChargement(error.message)
    else { setErreurChargement(null); setLignes((data ?? []) as Disponibilite[]) }
  }

  useEffect(() => {
    void charger()

    const canal = client()
      .channel('disponibilites-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'disponibilites' }, () => {
        void charger()
      })
      .subscribe()

    return () => { void client().removeChannel(canal) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const mesDonnees = lignes?.find((l) => l.user_id === userId) ?? null
  useEffect(() => {
    if (mesDonnees) setCreneau(mesDonnees.creneau)
  }, [mesDonnees?.creneau]) // eslint-disable-line react-hooks/exhaustive-deps

  const jeSuisLibre = mesDonnees?.libre ?? false
  const maintenant = Date.now()
  const autres = (lignes ?? [])
    .filter((l) => l.user_id !== userId && l.libre)
    .filter((l) => maintenant - new Date(l.maj_le).getTime() < FENETRE_MS)

  async function activer(nouveauCreneau: string) {
    if (!profil || whatsappManquant) return
    setOccupe(true)
    const { error } = await client().from('disponibilites').upsert(
      {
        user_id: userId,
        nom: profil.nom || 'Sans nom',
        whatsapp: profil.whatsapp,
        libre: true,
        creneau: nouveauCreneau,
        maj_le: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    )
    setOccupe(false)
    if (error) toast(messageErreurTable(error.message))
    else toast('Vous êtes marqué disponible.')
  }

  async function desactiver() {
    setOccupe(true)
    const { error } = await client().from('disponibilites').update({ libre: false }).eq('user_id', userId)
    setOccupe(false)
    if (error) toast(messageErreurTable(error.message))
    else toast('Vous n’êtes plus marqué disponible.')
  }

  return (
    <>
      <Carte>
        <TeteCarte icone="compagnon" titre="Trouver un compagnon" />
        <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <p className="note-aide">
            Un tableau partagé : ce que vous cochez ici est vu par tous les comptes
            connectés — pas le contenu de votre carnet, seulement votre disponibilité,
            votre WhatsApp et un mot sur ce que vous cherchez (sortir en prédication,
            un cours biblique à deux…), le temps que vous restez marqué disponible.
          </p>

          {erreurChargement ? (
            <p className="message message-erreur">{messageErreurTable(erreurChargement)}</p>
          ) : whatsappManquant ? (
            <p className="message message-info">
              Ajoutez votre numéro WhatsApp dans <strong>Réglages → Mon profil</strong> pour
              pouvoir vous marquer disponible — c'est ainsi que les autres vous joignent.
            </p>
          ) : (
            <>
              <label className="champ">
                <span>Créneau ou besoin (facultatif)</span>
                <ChampTexte
                  valeur={creneau}
                  placeholder="Ex. Cet après-midi, cours biblique par téléphone à 17h…"
                  onValider={(v) => { setCreneau(v); if (jeSuisLibre) void activer(v) }}
                />
              </label>

              <label className="bascule">
                <input
                  type="checkbox" checked={jeSuisLibre} disabled={occupe}
                  onChange={(e) => (e.target.checked ? void activer(creneau) : void desactiver())}
                />
                <span className="bascule-txt">
                  Je suis disponible
                  <small>
                    {jeSuisLibre
                      ? 'Les autres vous voient et peuvent vous écrire sur WhatsApp.'
                      : 'Personne ne vous voit tant que ce n’est pas coché.'}
                  </small>
                </span>
              </label>
            </>
          )}
        </div>
      </Carte>

      <Carte>
        <TeteCarte icone="cloche" titre="Disponibles en ce moment" />
        {erreurChargement ? (
          <div style={{ padding: '0 18px 18px' }}>
            <p className="message message-erreur">{messageErreurTable(erreurChargement)}</p>
          </div>
        ) : lignes === null ? (
          <div className="vide"><p>Chargement…</p></div>
        ) : autres.length === 0 ? (
          <Vide
            icone="compagnon"
            titre="Personne d’autre n’est marqué disponible pour l’instant."
            sous="Dès que quelqu’un se marque disponible, il apparaît ici — en direct."
          />
        ) : (
          <div className="liste">
            {autres.map((l) => (
              <LigneDisponible key={l.user_id} ligne={l} monNom={profil?.nom ?? ''} />
            ))}
          </div>
        )}
      </Carte>
    </>
  )
}

function LigneDisponible({ ligne, monNom }: { ligne: Disponibilite; monNom: string }) {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(ligne.maj_le).getTime()) / 60000))
  const depuis = minutes < 1 ? 'à l’instant' : `il y a ${duree(minutes)}`

  const message = `Bonjour ! C'est ${monNom || 'un compagnon du carnet'}. `
    + (ligne.creneau
        ? `Je vois votre message : « ${ligne.creneau} » — je suis partant(e), on s’organise ?`
        : 'Je vois que vous êtes disponible — ça vous dit qu’on s’organise ensemble ?')
  const lienWhatsapp = ligne.whatsapp
    ? `https://wa.me/${ligne.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`
    : null

  return (
    <div className="ligne" style={{ cursor: 'default' }}>
      <span className="ligne-pastille">{(ligne.nom || '?').trim().charAt(0).toUpperCase()}</span>
      <span className="ligne-corps">
        <span className="ligne-titre">{ligne.nom || 'Sans nom'}</span>
        <span className="ligne-sous">
          {ligne.creneau || 'Disponible'} · {depuis}
        </span>
      </span>
      {lienWhatsapp ? (
        <a className="btn btn-plein btn-sm" href={lienWhatsapp} target="_blank" rel="noreferrer">
          <Ico nom="partager" /> Proposer
        </a>
      ) : (
        <span className="ligne-fin" style={{ fontSize: 11.5 }}>Pas de WhatsApp</span>
      )}
    </div>
  )
}
