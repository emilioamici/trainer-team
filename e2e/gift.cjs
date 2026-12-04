// E2E: la dedica di Natale compare solo da «/?regalo», una volta sola, dopo la lingua e prima dell'accesso.
// Uso: npm run build && npx vite preview --port 4173 & poi node e2e/gift.cjs [cartella-screenshot]
const { chromium, devices } = require('playwright')
const BASE = 'http://localhost:4173/'
const SHOTS = process.argv[2]
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
const lang = (p) => p.getByRole('dialog', { name: 'Lingua / Language' })
const gift = (p) => p.getByRole('dialog', { name: /Buon Natale, Francesco/ })
const gate = (p) => p.getByRole('dialog', { name: 'Accesso' })
;(async () => {
  const b = await chromium.launch()
  // 1) dal QR: lingua → dedica → accesso
  let ctx = await b.newContext({ ...devices['iPhone 13'], locale: 'it-IT' }); let p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
  await p.goto(BASE + '?regalo'); await lang(p).waitFor({ timeout: 8000 })
  ok(await gift(p).count() === 0, 'dal QR: la lingua viene per prima, la dedica non è ancora visibile')
  ok(!/regalo/.test(p.url()), 'il parametro «?regalo» è tolto dall’indirizzo')
  await lang(p).getByRole('button', { name: /Italiano/ }).click()
  await gift(p).waitFor({ timeout: 5000 }); ok(true, 'scelta la lingua compare «Buon Natale, Francesco!»')
  ok(await gate(p).count() === 0, 'sotto la dedica non c’è ancora l’accesso')
  ok(await gift(p).getByText('Emilio', { exact: true }).count() === 1 && /pensando a te/.test(await gift(p).innerText()), 'ha il messaggio e la firma')
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/gift.png` })
  await gift(p).getByRole('button', { name: 'Scopri l’app' }).click(); await gift(p).waitFor({ state: 'detached' })
  await gate(p).waitFor({ timeout: 5000 }); ok(true, 'continuando si arriva alla schermata di accesso')
  await p.reload(); await p.waitForTimeout(1200)
  ok(await gift(p).count() === 0 && await gate(p).count() === 1, 'dopo il ricaricamento la dedica non ricompare')
  await p.goto(BASE + '?regalo'); await p.waitForTimeout(1200)
  ok(await gift(p).count() === 0, 'riaprendo il QR dopo averla vista non ricompare')
  ok(errs.length === 0, 'nessun errore in console ' + errs.join(' | ')); await ctx.close()

  // 2) il parametro sopravvive alla scelta della lingua e ricarica a metà non la perde
  ctx = await b.newContext({ ...devices['iPhone 13'], locale: 'en-GB' }); p = await ctx.newPage()
  await p.goto(BASE + '?regalo'); await lang(p).waitFor(); await p.reload(); await lang(p).waitFor()
  await lang(p).getByRole('button', { name: /English/ }).click()
  await p.getByRole('dialog', { name: /Merry Christmas, Francesco/ }).waitFor({ timeout: 5000 }); ok(true, 'in inglese: «Merry Christmas, Francesco!» (anche dopo un ricaricamento prima di scegliere la lingua)')
  await ctx.close()

  // 3) indirizzo normale: mai la dedica
  ctx = await b.newContext({ ...devices['iPhone 13'], locale: 'it-IT' }); p = await ctx.newPage()
  await p.goto(BASE); await lang(p).waitFor(); await lang(p).getByRole('button', { name: /Italiano/ }).click(); await p.waitForTimeout(1200)
  ok(await gift(p).count() === 0 && await gate(p).count() === 1, 'indirizzo normale: nessuna dedica, si va all’accesso')
  await ctx.close()

  // 4) in demo (accesso già saltato): la dedica viene comunque prima del tour
  ctx = await b.newContext({ ...devices['iPhone 13'], locale: 'it-IT' }); await ctx.addInitScript(() => { localStorage.setItem('trainer:gate', 'skip') })
  p = await ctx.newPage(); await p.goto(BASE + '?regalo'); await lang(p).waitFor(); await lang(p).getByRole('button', { name: /Italiano/ }).click(); await gift(p).waitFor()
  await p.waitForTimeout(1500); ok(await p.getByRole('dialog', { name: 'Tour guidato' }).count() === 0, 'il tour non parte sotto la dedica')
  await gift(p).getByRole('button', { name: 'Scopri l’app' }).click(); await p.getByRole('dialog', { name: 'Tour guidato' }).waitFor({ timeout: 8000 }); ok(true, 'dopo la dedica parte il tour')
  await ctx.close(); await b.close()
})().catch((e) => { console.error('ERRORE', e); process.exit(1) })
