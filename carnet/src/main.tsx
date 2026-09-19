import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import App from './App.tsx'
import { initInstallation } from './lib/installation'

// Avant l'affichage : le navigateur peut proposer l'installation très tôt.
initInstallation()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Rend l'application installable et utilisable hors ligne (une fois
// ouverte en ligne au moins une fois). Seulement en production : le
// serveur de développement n'en a pas besoin, et ça évite toute surprise
// pendant le travail sur le code.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((erreur) => {
      console.warn('Service worker non installé :', erreur)
    })
  })
}
