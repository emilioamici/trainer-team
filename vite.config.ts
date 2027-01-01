import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// Versione dell'app (1.0.<numero PR>): una sola fonte, package.json.
const appVersion = (JSON.parse(readFileSync('./package.json', 'utf8')) as { version: string }).version

// Su GitHub Pages l'app vive in /<nome-repo>/: la GitHub Action passa BASE_PATH (con un dominio personalizzato BASE_PATH=/).
const base = process.env.BASE_PATH || '/'

// Email dei coach (VITE_COACH_EMAILS, separate da virgola): nell'app entrano solo gli hash SHA-256, mai gli indirizzi in chiaro.
const coachHashes = (mode: string) =>
  (process.env.VITE_COACH_EMAILS || loadEnv(mode, process.cwd(), 'VITE_').VITE_COACH_EMAILS || '')
    .split(',').map((e) => e.trim().toLowerCase()).filter(Boolean)
    .map((e) => createHash('sha256').update(e).digest('hex'))

// jsPDF importa a richiesta html2canvas, dompurify e canvg (conversione di HTML/SVG): non li usiamo e peserebbero centinaia di KB
// in più nella build (e nella cache offline), quindi li sostituiamo con un modulo vuoto.
const emptyModule = fileURLToPath(new URL('./src/lib/emptyModule.ts', import.meta.url))

export default defineConfig(({ mode }) => ({
  base,
  resolve: { alias: { html2canvas: emptyModule, dompurify: emptyModule, canvg: emptyModule } },
  define: { __COACH_HASHES__: JSON.stringify(coachHashes(mode)), __APP_VERSION__: JSON.stringify(appVersion) },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt', // l'aggiornamento lo applica <AutoUpdate> nei momenti sicuri (apertura o background, mai a metà di qualcosa)
      includeAssets: ['brand/*.png', 'brand/*.webp', 'icons/*.png', 'icons/*.svg', 'privacy.html', 'esempio-piano.json', 'push-sw.js'],
      manifest: {
        name: 'Training Plan',
        short_name: 'Training Plan',
        description: "Piani di allenamento per atleti e coach, sincronizzati su Google Drive.",
        lang: 'it',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#faf8ff',
        theme_color: '#faf8ff',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,webp,json}'],
        navigateFallback: `${base}index.html`,
        navigateFallbackDenylist: [/privacy\.html$/],
        cleanupOutdatedCaches: true,
        importScripts: ['push-sw.js'],
      },
    }),
  ],
  test: { environment: 'node', include: ['src/**/*.test.ts', 'worker/src/**/*.test.ts'] },
}))
