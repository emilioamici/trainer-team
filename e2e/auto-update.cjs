// E2E: aggiornamento automatico (senza tasto «Aggiorna»). Una versione nuova si simula modificando dist/sw.js (ripristinato alla fine).
// 1) all'apertura, prima di qualsiasi tocco, l'app si ricarica da sola sulla versione nuova;
// 2) dopo un tocco aspetta il background; con un foglio aperto non si aggiorna nemmeno in background; chiuso il foglio, sì.
// Uso: npm run build && npx vite preview --port 4173 &  poi  node e2e/auto-update.cjs
const { chromium } = require('playwright')
const fs = require('node:fs')
const SW = __dirname + '/../dist/sw.js'
const original = fs.readFileSync(SW, 'utf8')
const setRev = (n) => fs.writeFileSync(SW, n ? original + `\n// e2e rev ${n}\n` : original) // ogni numero = una versione nuova
const BASE = 'http://localhost:4173/'
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT' })
  await ctx.addInitScript(() => {
    localStorage.setItem('trainer:lang_chosen', '1'); localStorage.setItem('trainer:gate', 'skip'); localStorage.setItem('trainer:walkthrough_done', '1'); localStorage.setItem('trainer:role', 'coach'); localStorage.setItem('trainer:seenVersion', '99.0.0')
    // visibilità finta: in un browser automatico la pagina è sempre «visible»
    Object.defineProperty(Document.prototype, 'visibilityState', { configurable: true, get: () => window.__vis || 'visible' })
    window.__setVis = (v) => { window.__vis = v; document.dispatchEvent(new Event('visibilitychange')) }
  })
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
  let loads = 0; p.on('load', () => { loads++ })
  const swReady = () => p.evaluate(async () => { const r = await navigator.serviceWorker.ready; return !!r.active })
  const checkForUpdate = () => p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r?.update() })

  await p.goto(BASE); await p.waitForSelector('text=Oggi >> visible=true')
  ok(await swReady(), 'service worker attivo')

  // 1) apertura con una versione nuova pronta: si ricarica da sola, senza tocchi
  setRev(1); loads = 0
  await p.reload(); await p.waitForSelector('text=Oggi >> visible=true')
  const t0 = Date.now(); while (loads < 2 && Date.now() - t0 < 12000) await p.waitForTimeout(250)
  ok(loads >= 2, `all’apertura la versione nuova si applica da sola (caricamenti: ${loads})`)
  await p.waitForSelector('text=Oggi >> visible=true')
  ok(await p.getByRole('button', { name: 'Aggiorna' }).count() === 0, 'nessun tasto «Aggiorna»')

  // 2) l'utente sta usando l'app: nessun ricaricamento finché resta in primo piano
  await p.waitForTimeout(1000)
  await p.mouse.click(200, 400) // un tocco qualsiasi
  setRev(2); loads = 0
  await checkForUpdate(); await p.waitForTimeout(4000)
  ok(loads === 0, 'dopo un tocco, in primo piano: non si ricarica')

  // foglio aperto (Impostazioni) e app in background: non si aggiorna
  await p.getByRole('button', { name: 'Impostazioni', exact: true }).first().click()
  await p.getByRole('dialog').last().waitFor()
  await p.evaluate(() => window.__setVis('hidden')); await p.waitForTimeout(3000)
  ok(loads === 0, 'con un foglio aperto non si aggiorna nemmeno in background')
  await p.evaluate(() => window.__setVis('visible')); await p.waitForTimeout(500)

  // foglio chiuso e app in background: si aggiorna
  await p.keyboard.press('Escape'); await p.waitForTimeout(800)
  if (await p.getByRole('dialog').count()) { await p.getByRole('dialog').last().getByRole('button', { name: /Chiudi/ }).first().click(); await p.waitForTimeout(800) }
  ok(await p.getByRole('dialog').count() === 0, 'foglio chiuso')
  await p.mouse.click(200, 400)
  await p.evaluate(() => window.__setVis('hidden'))
  const t1 = Date.now(); while (loads < 1 && Date.now() - t1 < 8000) await p.waitForTimeout(250)
  ok(loads >= 1, 'in background, senza fogli né bozze: si aggiorna')

  ok(errs.length === 0, 'nessun errore JS' + (errs.length ? ': ' + errs.join(' | ') : ''))
  await b.close()
})().catch((e) => { console.error(e); process.exitCode = 1 }).finally(() => { setRev(0); process.exit() }) // exit: in caso di errore il browser resta aperto e lo script non finirebbe mai
