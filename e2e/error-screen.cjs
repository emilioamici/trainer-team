// E2E: se l'interfaccia va in errore compare la schermata «Qualcosa è andato storto» (non la pagina bianca), con Ricarica e Copia.
// Uso: npm run build && npx vite preview --port 4173 &  poi  node e2e/error-screen.cjs
const { chromium } = require('playwright')
const BASE = 'http://localhost:4173/'
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
;(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, locale: 'it-IT', permissions: ['clipboard-read', 'clipboard-write'] })
  await ctx.addInitScript(() => { localStorage.setItem('trainer:lang_chosen', '1'); localStorage.setItem('trainer:gate', 'skip') })
  const p = await ctx.newPage()
  await p.goto(BASE + '?__test_crash=1'); const alert = p.getByRole('alert'); await alert.waitFor({ timeout: 8000 })
  ok(await alert.getByText('Qualcosa è andato storto').count() === 1, 'errore di interfaccia: compare «Qualcosa è andato storto»')
  ok(await alert.getByRole('button', { name: 'Ricarica l’app' }).count() === 1, 'c’è il tasto «Ricarica l’app»')
  await alert.getByRole('button', { name: 'Copia i dettagli dell’errore' }).click(); await p.waitForTimeout(300)
  ok(await alert.getByRole('button', { name: 'Copiato' }).count() === 1, 'copia dei dettagli eseguita')
  const clip = await p.evaluate(() => navigator.clipboard.readText())
  ok(/Training Plan \d+\.\d+\.\d+/.test(clip) && /Errore di prova/.test(clip), 'i dettagli contengono versione ed errore')
  await p.goto(BASE); await p.waitForSelector('text=Oggi >> visible=true')
  ok(await p.getByRole('alert').count() === 0, 'senza errore l’app si apre normalmente')
  await b.close()
})().catch((e) => { console.error('ERRORE', e); process.exit(1) })
