// E2E (atleta, demo): Worker e Strava simulati con page.route. Profilo → Collega Strava; feedback di una corsa a intervalli →
// «Compila da Strava» → scelta dell'attività → giri assegnati a Warm up / Main set / Cool down → risultati per fase.
// Uso: npm run build && npx vite preview --port 4173 & poi node e2e/strava.cjs [cartella-screenshot]
const { chromium } = require('playwright')
const SHOTS = process.argv[2]
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
const W = 'https://worker.test'
;(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT' })
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem('init')) return; sessionStorage.setItem('init', '1')
    localStorage.setItem('trainer:lang_chosen', '1'); localStorage.setItem('trainer:gate', 'skip'); localStorage.setItem('trainer:walkthrough_done', '1'); localStorage.setItem('trainer:role', 'athlete'); localStorage.setItem('trainer:seenVersion', '99.0.0')
    localStorage.setItem('trainer:cfg:pushUrl', 'https://worker.test')
    sessionStorage.setItem('trainer:token', JSON.stringify({ token: 'tok-fake', exp: Date.now() + 3600_000 }))
  })
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
  let connected = false; const seen = []
  await ctx.route(W + '/**', async (r) => {
    const req = r.request(); const u = new URL(req.url())
    if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors })
    seen.push(u.pathname + ' ' + (req.postData() || ''))
    if (u.pathname === '/health') return r.fulfill({ json: { ok: true, auth: true, push: false, bridge: false, ai: false, strava: true }, headers: cors })
    if (u.pathname === '/strava/status') return r.fulfill({ json: { connected, name: 'Anna Rossi' }, headers: cors })
    if (u.pathname === '/strava/connect') { connected = true; return r.fulfill({ json: { url: 'http://localhost:4173/?back=1#strava=ok' }, headers: cors }) }
    if (u.pathname === '/strava/disconnect') { connected = false; return r.fulfill({ json: { ok: true }, headers: cors }) }
    if (u.pathname === '/strava/activities') return r.fulfill({ json: { activities: [{ id: 2, name: 'Ripetute al parco', sport: 'Run', date: '2026-03-02T07:00', distanceM: 6600, movingS: 2250, elapsedS: 2400 }] }, headers: cors })
    if (u.pathname === '/strava/laps') return r.fulfill({ json: { laps: [
      { i: 1, name: '', distanceM: 2000, movingS: 700 }, { i: 2, name: '', distanceM: 800, movingS: 190 }, { i: 3, name: '', distanceM: 800, movingS: 192 }, { i: 4, name: '', distanceM: 3000, movingS: 1100 } ] }, headers: cors })
    return r.fulfill({ status: 404, json: {}, headers: cors })
  })
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
  await p.goto('http://localhost:4173/'); await p.waitForSelector('text=Oggi')

  // ---- Profilo: collega ----
  await p.getByRole('button', { name: 'Impostazioni', exact: true }).first().click(); await p.waitForTimeout(700)
  const acc = p.getByRole('button', { name: /^Strava/ })
  ok(await acc.count() === 1, 'il Worker con Strava attivo mostra la sezione Strava nel Profilo')
  await acc.click(); await p.waitForTimeout(300)
  ok(await p.getByRole('button', { name: 'Collega Strava' }).count() === 1, 'non collegato: tasto «Collega Strava»')
  await p.getByRole('button', { name: 'Collega Strava' }).click()
  await p.waitForSelector('text=Strava collegato'); ok(true, 'ritorno da Strava (#strava=ok): avviso «Strava collegato»')
  ok(!/strava/.test(await p.evaluate(() => location.hash)), 'l’indirizzo viene ripulito')

  await p.keyboard.press('Escape'); await p.waitForTimeout(500)
  // ---- Piano: corsa a intervalli del 2 marzo 2026 → feedback ----
  await p.getByRole('navigation').getByRole('button', { name: 'Piano', exact: true }).click(); await p.waitForTimeout(500)
  await p.locator('[data-tour="plan-add"]').click(); await p.waitForTimeout(500)
  const ed = p.getByRole('dialog', { name: 'Nuovo allenamento' })
  await ed.getByRole('combobox', { name: 'Disciplina' }).selectOption('corsa_intervalli')
  await ed.getByRole('textbox').first().fill('Ripetute del lunedì')
  await ed.getByRole('button', { name: 'Salva', exact: true }).click(); await p.waitForTimeout(700)
  await p.getByRole('button', { name: /Completa & inserisci feedback/ }).first().click({ timeout: 4000 }).catch(async () => {
    await p.locator('main').getByText('Ripetute del lunedì').first().click(); await p.waitForTimeout(400)
    await p.getByRole('button', { name: /Completa & inserisci feedback/ }).first().click()
  })
  await p.waitForTimeout(500)
  const fb = p.getByRole('dialog', { name: 'Com’è andata?' })
  ok(await fb.getByRole('button', { name: 'Compila da Strava' }).count() === 1, 'feedback di una corsa: compare «Compila da Strava»')
  await fb.getByRole('button', { name: 'Compila da Strava' }).click(); await p.waitForTimeout(500)
  const pick = p.getByTestId('strava-picker')
  ok(/Ripetute al parco/.test(await pick.innerText()), 'elenco delle attività del giorno')
  await pick.getByRole('button', { name: /Ripetute al parco/ }).click(); await p.waitForTimeout(500)
  const sels = pick.getByRole('combobox')
  ok(await sels.count() === 4, 'intervalli: un menu per ogni giro (4)')
  ok(await sels.nth(0).inputValue() === 'warmup' && await sels.nth(3).inputValue() === 'cooldown' && await sels.nth(1).inputValue() === 'main', 'assegnazione automatica: warm up · main set · cool down')
  await sels.nth(3).selectOption('skip') // escludo l'ultimo giro
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/strava-laps.png` })
  await pick.getByRole('button', { name: 'Usa le fasi scelte' }).click(); await p.waitForTimeout(500)
  ok(await fb.getByRole('textbox', { name: 'Distanza (km)' }).inputValue() === '6.6', 'distanza totale copiata (6.6 km)')
  ok(await fb.getByRole('textbox', { name: 'Passo medio al km' }).inputValue() === '5:41 /km', 'passo medio copiato')
  const ph = await fb.getByTestId('phase-results').innerText()
  ok(/Warm up: 2 km · 12' · 5:50 \/km/.test(ph) && /Main set: 1.6 km/.test(ph) && !/Cool down/.test(ph), 'risultati per fase (giro escluso fuori): ' + ph.replace(/\n/g, ' | '))
  await fb.getByRole('button', { name: 'Salva', exact: true }).click(); await p.waitForTimeout(700)
  await p.locator('main').getByText('Ripetute del lunedì').first().click().catch(() => undefined); await p.waitForTimeout(500)
  ok(/Warm up: 2 km/.test(await p.locator('body').innerText()), 'il riepilogo dell’allenamento mostra i risultati per fase')
  await p.keyboard.press('Escape'); await p.waitForTimeout(400)
  ok(!seen.some((x) => /gps|heartrate/i.test(x)), 'nessun dato extra richiesto')

  // ---- scollega ----
  await p.getByRole('button', { name: 'Impostazioni', exact: true }).first().click(); await p.waitForTimeout(600)
  if (await p.getByRole('button', { name: 'Scollega Strava' }).count() === 0) { await p.getByRole('button', { name: /^Strava/ }).click(); await p.waitForTimeout(300) }
  await p.getByRole('button', { name: 'Scollega Strava' }).click(); await p.waitForTimeout(400)
  ok(await p.getByRole('button', { name: 'Collega Strava' }).count() === 1, 'scollegato: torna «Collega Strava»')
  ok(errs.length === 0, 'nessun errore JS ' + errs.join(' | '))
  await b.close()
})().catch((e) => { console.error('ERRORE', e); process.exit(1) })
