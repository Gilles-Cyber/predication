import { useEffect, useRef, type FormEvent, type ReactNode } from 'react'

type Props = {
  ouverte: boolean
  titre: string
  onFermer: () => void
  onValider: () => void
  children: ReactNode
  libelleValider?: string
  onSupprimer?: () => void
}

/** Fenêtre de saisie, bâtie sur <dialog> : le navigateur gère le fond
 *  grisé, la touche Échap et le piège de focus. */
export function Modale({
  ouverte, titre, onFermer, onValider, children,
  libelleValider = 'Enregistrer', onSupprimer,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (ouverte && !d.open) d.showModal()
    if (!ouverte && d.open) d.close()
  }, [ouverte])

  function soumettre(ev: FormEvent) {
    ev.preventDefault()
    onValider()
  }

  return (
    <dialog ref={ref} className="feuille-modale" onCancel={(e) => { e.preventDefault(); onFermer() }}>
      {/* Le contenu n'est monté que lorsque la fenêtre s'ouvre : les
          champs repartent ainsi de l'état voulu à chaque ouverture. */}
      {ouverte && (
        <form onSubmit={soumettre}>
          <header className="modale-tete">
            <h2>{titre}</h2>
            <button type="button" className="btn-fermer" onClick={onFermer} aria-label="Fermer">
              &times;
            </button>
          </header>

          <div className="modale-corps">{children}</div>

          <footer className="modale-pied">
            {onSupprimer && (
              <button type="button" className="btn btn-danger-doux" onClick={onSupprimer}>
                Supprimer
              </button>
            )}
            <span className="espace" />
            <button type="button" className="btn btn-fantome" onClick={onFermer}>
              Annuler
            </button>
            <button type="submit" className="btn btn-plein">
              {libelleValider}
            </button>
          </footer>
        </form>
      )}
    </dialog>
  )
}
