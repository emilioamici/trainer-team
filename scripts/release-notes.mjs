#!/usr/bin/env node
// Stampa le note (Markdown) della versione indicata (default: quella di package.json) prendendole da src/lib/changelog.ts.
// Usato da .github/workflows/release.yml. Uso: node scripts/release-notes.mjs [versione]
import { build } from 'esbuild'
import { readFileSync } from 'node:fs'

const version = process.argv[2] ?? JSON.parse(readFileSync('package.json', 'utf8')).version
// il changelog è TypeScript: lo si compila al volo con esbuild (dipendenza di sviluppo dichiarata: con Vite 8 non arriva più da Vite)
const out = await build({ entryPoints: ['src/lib/releaseNotes.ts'], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent' })
const mod = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'))
const notes = mod.releaseNotes(version)
if (!notes) { console.error(`Nessuna voce di changelog per la versione ${version}`); process.exit(1) }
console.log(notes)
