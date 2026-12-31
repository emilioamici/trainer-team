// E2E: schede dell'atleta (Oggi · Piano · Potenziamento · Progressi) — modalità demo, nessun account.
const { chromium } = require('playwright')
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
const mk = async (b, w = 390, h = 844) => {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, locale: 'it-IT', colorScheme: 'dark' })
  await ctx.addInitScript(() => {
    localStorage.setItem('trainer:lang_chosen', '1')
    localStorage.setItem('trainer:gate', 'skip')
    localStorage.setItem('trainer:tutorial_completed', 'true')
  })
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
  await p.goto('http://localhost:4173/'); await p.waitForSelector('text=Oggi >> visible=true')
  return { ctx, p, errs }
}
;(async () => {
  const b = await chromium.launch()
  const A = await mk(b)
  const nav = A.p.getByRole('navigation').getByRole('button')
  ok((await nav.allInnerTexts()).map((x) => x.trim()).join('|') === 'Oggi|Piano|Potenziamento|Progressi', 'mobile: barra con Oggi · Piano · Potenziamento · Progressi')
  ok(A.errs.length === 0, 'mobile: nessun errore in console')
  await A.ctx.close()

  const D = await mk(b, 1280, 800)
  ok(await D.p.getByRole('navigation').getByRole('button', { name: 'Progressi', exact: true }).isVisible(), 'desktop: Progressi nella barra laterale')
  ok(await D.p.getByRole('navigation').getByRole('button', { name: 'Atleti', exact: true }).count() === 0, 'desktop: nessun tab Atleti')
  await D.ctx.close()
  await b.close()
})().catch((e) => { console.error('ERRORE', e); process.exit(1) })
