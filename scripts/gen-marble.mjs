// Genera src/nostalgia.css: tema «Modalità Nostalgia» (nero con venature dorate effetto marmo, accenti oro).
// Uso: node scripts/gen-marble.mjs
// Le venature sono isolinee di un rumore morbido (feTurbulence) tracciate con una tabella di trasferimento: nessuna immagine da scaricare.
import { writeFileSync } from 'node:fs'

const enc = (svg) => `url("data:image/svg+xml,${svg.replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E')}")`
const T = (n, at, w, k = 1) => Array.from({ length: n }, (_, i) => Math.max(0, k * (1 - Math.min(...at.map((a) => Math.abs(i / (n - 1) - a))) / w)).toFixed(2)).join(' ')
const veins = (freq, oct, seed, rgb, table, size = 900) => enc(
  `<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'><filter id='v' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${freq}' numOctaves='${oct}' seed='${seed}' stitchTiles='stitch'/><feColorMatrix type='matrix' values='0 0 0 0 ${rgb[0]}  0 0 0 0 ${rgb[1]}  0 0 0 0 ${rgb[2]}  1 0 0 0 0'/><feComponentTransfer><feFuncA type='table' tableValues='${table}'/></feComponentTransfer></filter><rect width='100%' height='100%' filter='url(%23v)'/></svg>`)
const cloud = (freq, seed, a = 0.9, b = -0.32) => enc(
  `<svg xmlns='http://www.w3.org/2000/svg' width='900' height='900'><filter id='c' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${freq}' numOctaves='4' seed='${seed}' stitchTiles='stitch'/><feColorMatrix type='matrix' values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  ${a} 0 0 0 ${b}'/></filter><rect width='100%' height='100%' filter='url(%23c)'/></svg>`)

const GOLD = [0.83, 0.69, 0.22]
// sfondo: nuvole grigie + venature dorate e bianche
const page = [
  `${veins('0.0035 0.009', 5, 21, GOLD, T(96, [0.3, 0.45, 0.6], 0.008))} 0 0/900px`,
  `${veins('0.005 0.012', 5, 4, [1, 1, 1], T(96, [0.4, 0.55], 0.007, 0.8))} 0 0/900px`,
  `${cloud('0.004 0.007', 8)} 0 0/900px`,
].join(', ')
// schede: solo venature fini e discrete
const card = [
  `${veins('0.006 0.014', 5, 21, GOLD, T(96, [0.3, 0.5], 0.006, 0.55), 600)} 0 0/600px`,
  `${veins('0.008 0.016', 4, 4, [1, 1, 1], T(96, [0.45], 0.005, 0.25), 600)} 0 0/600px`,
].join(', ')

const css = `/* Generato da scripts/gen-marble.mjs — non modificare a mano. */
/* Modalità Nostalgia (solo coach): nero marmoreo, accenti oro. data-theme=dark è già forzato dall'app. */
:root[data-nostalgia='on'][data-theme='dark']:not(#_) {
  --bg: 18 17 15; --surface: 30 28 24; --ink: 246 241 229; --muted: 178 169 148; --line: 74 66 46;
  --brand: 212 175 55; --onbrand: 24 19 6;
  --glass: 30 28 24 / 0.78; --glass-strong: 30 28 24 / 0.94;
  --glass-edge: 232 199 102 / 0.28; --glass-edge-soft: 232 199 102 / 0.10; --glass-shade: 0 0 0 / 0.55; --scrim: 0 0 0 / 0.68;
  --blob-a: 212 175 55 / 0.20; --blob-b: 255 255 255 / 0.05; --blob-c: 168 132 31 / 0.18;
  --marble: ${page};
  --marble-card: ${card};
}
html[data-nostalgia='on'] body::before {
  content: ''; position: fixed; inset: 0; z-index: -11; pointer-events: none;
  background: var(--marble), rgb(var(--bg)); opacity: 0.55;
}
html[data-nostalgia='on'] .card {
  background-image: var(--marble-card);
  border-color: rgb(var(--brand) / 0.28);
}
html[data-nostalgia='on'] .btn-primary {
  background-image: linear-gradient(135deg, #f0d57a 0%, #d4af37 48%, #a8841f 100%);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.45), 0 8px 22px -8px rgb(212 175 55 / 0.6);
}
html[data-nostalgia='on'] .chip-on { background-image: linear-gradient(135deg, #f0d57a 0%, #d4af37 55%, #a8841f 100%); }
html[data-nostalgia='on'] h1 { background: linear-gradient(180deg, #f6e3a1, #d4af37 70%); -webkit-background-clip: text; background-clip: text; color: transparent; }
`
writeFileSync('src/nostalgia.css', css)
console.log('src/nostalgia.css', css.length, 'byte')
