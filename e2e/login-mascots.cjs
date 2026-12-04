// E2E: schermata d'accesso — atleta = le mascotte dei quattro sport; coach = quello con la felpa. Nessun account.
// Uso: npm run build && npx vite preview --port 4173 &  poi  node e2e/login-mascots.cjs [cartella-screenshot]
const { chromium } = require('playwright')
const BASE = 'http://localhost:4173/'
const SHOTS = process.argv[2]
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT' })
  await ctx.addInitScript(() => { localStorage.setItem('trainer:lang_chosen', '1') })
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
  await p.goto(BASE)
  const gate = p.getByRole('dialog', { name: 'Accesso' }); await gate.waitFor()
  const loaded = (sel) => p.waitForFunction((s) => { const l = [...document.querySelectorAll(s)]; return l.length > 0 && l.every((i) => i.complete && i.naturalWidth > 0) }, sel, { timeout: 5000 }).then(() => true, () => false)
  ok(await gate.getByRole('button', { name: /Sono un atleta/ }).count() === 1, 'accesso: l’atleta è la scelta di partenza')
  const srcs = await gate.locator('[data-testid="sport-mascots"] img').evaluateAll((l) => l.map((i) => i.getAttribute('src')))
  ok(srcs.length === 4 && ['corsa', 'palestra', 'hyrox', 'spartan'].every((s) => srcs.some((x) => x.includes('mascot-' + s))), `atleta: le quattro mascotte degli sport (${srcs.map((x) => x.split('mascot-')[1]).join(', ')})`)
  ok(await loaded('[data-testid="sport-mascots"] img'), 'atleta: le immagini si caricano')
  ok(!srcs.some((x) => /mascot-(atleta|coach)/.test(x)), 'atleta: niente più la vecchia mascotte')
  ok(await gate.getByText('Trainer Team', { exact: true }).count() === 1 && await gate.getByText('FM', { exact: true }).count() === 0, 'il titolo è «Trainer Team», non più «FM Coach»')
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/login-atleta.png` })
  await gate.getByRole('button', { name: /Sono il Coach/ }).click(); await p.waitForTimeout(300)
  const coach = gate.locator('img[src*="mascot-coach-felpa-bust"]')
  ok(await coach.count() === 1 && await gate.locator('[data-testid="sport-mascots"]').count() === 0, 'coach: la mascotte con la felpa al posto di quelle degli sport')
  ok(await loaded('img[src*="mascot-coach-felpa-bust"]'), 'coach: l’immagine si carica')
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/login-coach.png` })
  ok(errs.length === 0, 'nessun errore in console ' + errs.join(' | '))
  await b.close()
})().catch((e) => { console.error('ERRORE', e); process.exit(1) })
