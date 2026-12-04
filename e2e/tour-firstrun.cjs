// E2E: il tour guidato è la guida iniziale. Alla prima apertura parte da solo (demo, nessun account), con il benvenuto;
// una volta finito non riparte; chi aveva completato il vecchio tutorial non lo vede.
// Uso: npm run build && npx vite preview --port 4173 &  poi  node e2e/tour-firstrun.cjs
const { chromium } = require('playwright')
const BASE = 'http://localhost:4173/'
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT' })
  await ctx.addInitScript(() => { localStorage.setItem('trainer:lang_chosen', '1'); if (!localStorage.getItem('trainer:gate')) localStorage.setItem('trainer:gate', 'skip') })
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
  const dlg = p.getByRole('dialog', { name: 'Tour guidato' })
  await p.goto(BASE); await dlg.waitFor({ timeout: 8000 })
  ok(true, 'prima apertura: il tour parte da solo')
  ok(/Benvenuto/.test(await dlg.locator('h3').innerText()), 'primo passo: benvenuto')
  ok(await dlg.locator('img').count() === 2, 'il benvenuto mostra le due mascotte')
  ok(await p.getByRole('dialog', { name: /Tutorial/ }).count() === 0, 'nessun tutorial iniziale')
  for (let n = 0; n < 30; n++) { await p.waitForTimeout(450); const f = dlg.getByRole('button', { name: /^Fine/ }); if (await f.count()) { await f.click(); break } await dlg.getByRole('button', { name: /Avanti/ }).click() }
  await dlg.waitFor({ state: 'detached' })
  ok(await p.evaluate(() => localStorage.getItem('trainer:walkthrough_done')) === '1', 'tour finito: completamento ricordato')
  await p.reload(); await p.waitForSelector('text=Oggi'); await p.waitForTimeout(1500)
  ok(await dlg.count() === 0, 'dopo il completamento non riparte')
  await p.getByRole('button', { name: 'Impostazioni', exact: true }).first().click()
  ok(await p.getByText('Tutorial iniziale').count() === 0, 'Impostazioni: la voce «Tutorial iniziale» non c’è più')
  ok(await p.getByRole('button', { name: 'Avvia', exact: true }).count() === 1, 'Impostazioni: il «Tour guidato» si rivede da lì')
  ok(errs.length === 0, 'nessun errore in console ' + errs.join(' | '))
  await ctx.close()
  // percorso reale dalla schermata di accesso: «Prova senza account» con il ruolo scelto, il tour è quello giusto
  for (const [pick, title, steps] of [['Sono il Coach', /Benvenuto Coach/, 14], ['Sono un atleta', /Benvenuto in Trainer Team/, 12]]) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT' })
    await c.addInitScript(() => { localStorage.setItem('trainer:lang_chosen', '1') })
    const d = await c.newPage(); await d.goto(BASE); await d.getByText(pick).click(); await d.getByRole('button', { name: /Prova senza account/ }).click()
    const t = d.getByRole('dialog', { name: 'Tour guidato' }); await t.waitFor({ timeout: 8000 })
    ok(title.test(await t.locator('h3').innerText()) && new RegExp('di ' + steps + '$', 'i').test(await t.locator('p.label').first().innerText()), `demo da «${pick}»: parte il tour giusto (${steps} passi)`)
    await c.close()
  }
  const old = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT' })
  await old.addInitScript(() => { localStorage.setItem('trainer:lang_chosen', '1'); localStorage.setItem('trainer:gate', 'skip'); localStorage.setItem('trainer:tutorial_completed', 'true') })
  const q = await old.newPage(); await q.goto(BASE); await q.waitForSelector('text=Oggi'); await q.waitForTimeout(1500)
  ok(await q.getByRole('dialog', { name: 'Tour guidato' }).count() === 0, 'chi aveva il vecchio tutorial completato non vede il tour da solo')
  await b.close()
})().catch((e) => { console.error('ERRORE', e); process.exit(1) })
