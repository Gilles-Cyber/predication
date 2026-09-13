import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ReactNode,
} from 'react'

const Contexte = createContext<(message: string) => void>(() => {})

export const useToast = () => useContext(Contexte)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null)
  const minuteur = useRef<number | undefined>(undefined)

  const montrer = useCallback((m: string) => {
    setMessage(m)
    window.clearTimeout(minuteur.current)
    minuteur.current = window.setTimeout(() => setMessage(null), 2800)
  }, [])

  useEffect(() => () => window.clearTimeout(minuteur.current), [])

  const valeur = useMemo(() => montrer, [montrer])

  return (
    <Contexte.Provider value={valeur}>
      {children}
      <div className={message ? 'toast visible' : 'toast'} role="status" aria-live="polite">
        {message}
      </div>
    </Contexte.Provider>
  )
}
