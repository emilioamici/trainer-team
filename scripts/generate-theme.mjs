// Genera src/theme/colors.css, src/palettes.css e src/lib/palettes.data.ts:
// i ruoli colore di Material 3 (chiaro e scuro) dal colore seed, con la libreria ufficiale di Google.
// Uso: npm run theme            (seed predefinito #1D64EC + tutte le palette)
//      npm run theme -- #6750A4 (un altro seed predefinito)
import { writeFileSync } from 'node:fs'
import { createServer } from 'vite'

const DEFAULT_SEED = process.argv[2] ?? '#1D64EC'
const SUCCESS = '#109554'
const TRANSFER = '#0284C7'
const WARNING = '#B45309'

const PALETTE_DEFS = [
  { id: 'notte', it: 'Notte viola', en: 'Violet night', seed: '#5B4B86' },
  { id: 'bordeaux', it: 'Caffè bordeaux', en: 'Coffee burgundy', seed: '#6D2932' },
  { id: 'foresta', it: 'Foresta', en: 'Forest', seed: '#375534' },
  { id: 'rubino', it: 'Rubino e blu', en: 'Ruby and blue', seed: '#A42527' },
  { id: 'oceano', it: 'Oceano', en: 'Ocean', seed: '#052659' },
  { id: 'pesca', it: 'Pesca e rosa', en: 'Peach and rose', seed: '#C0533F' },
]

// la libreria ha import senza estensione che Node da solo non risolve: la carica Vite
const server = await createServer({ configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, ws: false }, ssr: { noExternal: true } })
const { Hct, SchemeTonalSpot, SchemeFidelity, TonalPalette, Blend, argbFromHex, hexFromArgb } = await server.ssrLoadModule('@material/material-color-utilities')

const ROLES = [
  'primary', 'onPrimary', 'primaryContainer', 'onPrimaryContainer', 'inversePrimary',
  'secondary', 'onSecondary', 'secondaryContainer', 'onSecondaryContainer',
  'tertiary', 'onTertiary', 'tertiaryContainer', 'onTertiaryContainer',
  'error', 'onError', 'errorContainer', 'onErrorContainer',
  'surface', 'surfaceDim', 'surfaceBright',
  'surfaceContainerLowest', 'surfaceContainerLow', 'surfaceContainer', 'surfaceContainerHigh', 'surfaceContainerHighest',
  'onSurface', 'onSurfaceVariant', 'inverseSurface', 'inverseOnSurface',
  'outline', 'outlineVariant', 'shadow', 'scrim',
]
const kebab = (s) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)

function roles(seed, dark) {
  const scheme = new SchemeTonalSpot(Hct.fromInt(argbFromHex(seed)), dark, 0)
  // primary viene dallo schema «Fidelity», che nel container tiene il colore del brand; come in Money Duo e Clean Duo
  const brand = new SchemeFidelity(Hct.fromInt(argbFromHex(seed)), dark, 0)
  const out = ROLES.map((r) => [kebab(r), hexFromArgb((/primary/i.test(r) ? brand : scheme)[r])])
  if (dark) {
    // nello scuro sfondi, superfici e bordi sono neri e grigi neutri: stessi toni M3, senza tinta
    const grey = TonalPalette.fromHueAndChroma(0, 0)
    for (const role of out) if (/surface|outline/.test(role[0])) role[1] = hexFromArgb(grey.tone(Hct.fromInt(argbFromHex(role[1])).tone))
  }
  const addCustom = (name, hex) => {
    const pal = TonalPalette.fromInt(Blend.harmonize(argbFromHex(hex), argbFromHex(seed)))
    const tones = dark ? [80, 20, 30, 90] : [40, 100, 90, 30]
    ;[name, `on-${name}`, `${name}-container`, `on-${name}-container`].forEach((n, i) => out.push([n, hexFromArgb(pal.tone(tones[i]))]))
  }
  addCustom('success', SUCCESS)
  addCustom('transfer', TRANSFER)
  // warning: in chiaro tono 35 per avere contrasto >= 4.5:1 su tutte le surface-container; in scuro tono 80
  const warnPal = TonalPalette.fromInt(Blend.harmonize(argbFromHex(WARNING), argbFromHex(seed)))
  const warnTones = dark ? [80, 20, 30, 90] : [35, 100, 90, 25]
  ;['warning', 'on-warning', 'warning-container', 'on-warning-container'].forEach((n, i) => out.push([n, hexFromArgb(warnPal.tone(warnTones[i]))]))
  return out
}

const block = (sel, seed, dark, pad = '') =>
  `${pad}${sel} {\n${roles(seed, dark).map(([n, v]) => `${pad}  --md-sys-color-${n}: ${v};`).join('\n')}\n${pad}  color-scheme: ${dark ? 'dark' : 'light'};\n${pad}}`

writeFileSync(new URL('../src/theme/colors.css', import.meta.url), `/* GENERATO da scripts/generate-theme.mjs (npm run theme): non modificare a mano. Seed: ${DEFAULT_SEED} */
${block(':root', DEFAULT_SEED, false)}
@media (prefers-color-scheme: dark) {
${block(":root:not([data-theme='light'])", DEFAULT_SEED, true, '  ')}
}
${block(":root[data-theme='dark']", DEFAULT_SEED, true)}
`)

const palCss = PALETTE_DEFS.map((p) => `/* ${p.it} (${p.seed}) */
${block(`:root[data-palette='${p.id}']`, p.seed, false)}
@media (prefers-color-scheme: dark) {
${block(`:root[data-palette='${p.id}']:not([data-theme='light'])`, p.seed, true, '  ')}
}
${block(`:root[data-palette='${p.id}'][data-theme='dark']`, p.seed, true)}`).join('\n\n')

writeFileSync(new URL('../src/palettes.css', import.meta.url), `/* GENERATO da scripts/generate-theme.mjs (npm run theme): non modificare a mano. */\n\n${palCss}\n`)

const mapOf = (arr) => Object.fromEntries(arr)
const palData = PALETTE_DEFS.map((p) => {
  const l = mapOf(roles(p.seed, false))
  const d = mapOf(roles(p.seed, true))
  return {
    id: p.id,
    it: p.it,
    en: p.en,
    light: l.surface,
    dark: d.surface,
    swatch: [l.primary, l['secondary-container'], l['tertiary-container'], l['surface-container-high']],
  }
})

writeFileSync(new URL('../src/lib/palettes.data.ts', import.meta.url), `// Generato da scripts/generate-theme.mjs — non modificare a mano.
export interface PaletteInfo { id: string; it: string; en: string; light: string; dark: string; swatch: string[] }
export const PALETTES: PaletteInfo[] = ${JSON.stringify(palData, null, 2)}
`)

await server.close()
console.log(`Tema Material 3 generato (default: ${DEFAULT_SEED}, ${PALETTE_DEFS.length} palette)`)
