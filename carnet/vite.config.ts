import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// « root » est fixé explicitement : sans lui, Vite sert le dossier depuis
// lequel le processus a été lancé (process.cwd()), pas forcément celui de
// ce fichier de config — piège rencontré quand le serveur est démarré
// depuis le dossier parent avec --config carnet/vite.config.ts.
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [react()],
})
