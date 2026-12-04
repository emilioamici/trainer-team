// E2E: l'atleta vede nella schermata «Oggi» il nome del proprio coach (e non c'è più nessun nome fisso nell'intestazione). Modalità demo.
// Uso: npm run build && npx vite preview --port 4173 &  poi  node e2e/coach-name.cjs
const { chromium } = require('playwright')
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
;(async () => {
  const b = await chromium.launch()
  const mk = async (role) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT', colorScheme: 'dark' })
    await ctx.addInitScript((r) => { localStorage.setItem('trainer:lang', 'it'); localStorage.setItem('trainer:gate', 'skip'); localStorage.setItem('trainer:tutorial_completed', 'true'); localStorage.setItem('trainer:tour_completed', 'true'); localStorage.setItem('trainer:role', r) }, role)
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
    await p.goto('http://localhost:4173/'); await p.waitForSelector('text=Oggi'); await p.waitForTimeout(800)
    return { ctx, p, errs }
  }
  const A = await mk('athlete')
  const my = A.p.getByTestId('my-coach')
  ok(await my.count() === 1 && (await my.innerText()).includes('Il tuo coach') && (await my.innerText()).includes('Coach Demo'), 'atleta: in «Oggi» compare «Il tuo coach: Coach Demo»')
  ok(!(await A.p.locator('body').innerText()).includes('Francesco'), 'nessun nome fisso («Francesco») nell’app')
  ok(await A.p.getByRole('img', { name: 'Trainer Team' }).count() >= 1, 'l’intestazione è il nome dell’app, non di una persona')
  ok(A.errs.length === 0, 'atleta: nessun errore ' + A.errs.join('|'))
  await A.ctx.close()
  const C = await mk('coach')
  ok(await C.p.getByTestId('my-coach').count() === 0, 'coach: la riga «Il tuo coach» non c’è')
  await C.ctx.close()
  await b.close()
})().catch((e) => { console.error('ERRORE', e); process.exit(1) })
