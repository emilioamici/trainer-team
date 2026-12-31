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
  let connected = false; let stravaOn = true; const seen = []
  await ctx.route(W + '/**', async (r) => {
    const req = r.request(); const u = new URL(req.url())
    if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors })
    seen.push(u.pathname + ' ' + (req.postData() || ''))
    if (u.pathname === '/health') return r.fulfill({ json: { ok: true, auth: true, push: false, bridge: false, ai: false, strava: stravaOn }, headers: cors })
    if (u.pathname === '/strava/status') return r.fulfill({ json: { connected, name: 'Anna Rossi' }, headers: cors })
    if (u.pathname === '/strava/connect') { connected = true; return r.fulfill({ json: { url: 'http://localhost:4173/?back=1#strava=ok' }, headers: cors }) }
    if (u.pathname === '/strava/disconnect') { connected = false; return r.fulfill({ json: { ok: true }, headers: cors }) }
    if (u.pathname === '/strava/activities') { const d = JSON.parse(req.postData() || '{}').date || '2026-03-02'; const prev = new Date(Date.parse(d + 'T12:00:00Z') - 86400000).toISOString().slice(0, 10); const fix = (a) => ({ ...a, date: a.date.replace('2026-03-02', d).replace('2026-03-01', prev) }); return r.fulfill({ json: { activities: [{ id: 2, name: 'Ripetute al parco', sport: 'Run', date: '2026-03-02T07:00', distanceM: 6600, movingS: 2250, elapsedS: 2400 }, { id: 3, name: 'Riscaldamento', sport: 'Run', date: '2026-03-02T06:30', distanceM: 2000, movingS: 700, elapsedS: 700 }, { id: 4, name: 'Defaticamento', sport: 'Run', date: '2026-03-02T08:00', distanceM: 1000, movingS: 360, elapsedS: 360 }, { id: 6, name: 'Corsa di ieri', sport: 'Run', date: '2026-03-01T18:00', distanceM: 6500, movingS: 2300, elapsedS: 2300 }, { id: 5, name: 'Palestra serale', sport: 'WeightTraining', date: '2026-03-02T19:00', distanceM: 0, movingS: 3300, elapsedS: 3600 }].map(fix) }, headers: cors }) }
    if (u.pathname === '/strava/laps') return r.fulfill({ json: { laps: [
      { i: 1, name: '', distanceM: 2000, movingS: 700 }, { i: 2, name: '', distanceM: 800, movingS: 190 }, { i: 3, name: '', distanceM: 800, movingS: 192 }, { i: 4, name: '', distanceM: 3000, movingS: 1100 } ] }, headers: cors })
    return r.fulfill({ status: 404, json: {}, headers: cors })
  })
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
  await p.goto('http://localhost:4173/'); await p.waitForSelector('text=Oggi >> visible=true')

  // ---- Profilo: collega ----
  await p.getByRole('button', { name: 'Impostazioni', exact: true }).first().click(); await p.waitForTimeout(700)
  const acc = p.getByRole('button', { name: /^Strava/ })
  ok(await acc.count() === 1, 'il Worker con Strava attivo mostra la sezione Strava nel Profilo')
  await acc.click(); await p.waitForTimeout(300)
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/strava-profile.png` })
  ok(await p.getByRole('button', { name: 'Collega Strava' }).count() === 1, 'non collegato: tasto «Collega Strava»')
  await p.getByRole('button', { name: 'Collega Strava' }).click()
  await p.waitForSelector('text=Strava collegato'); ok(true, 'ritorno da Strava (#strava=ok): avviso «Strava collegato»')
  ok(!/strava/.test(await p.evaluate(() => location.hash)), 'l’indirizzo viene ripulito')

  await p.keyboard.press('Escape'); await p.waitForTimeout(500)
  // ---- Piano: corsa a intervalli del 2 marzo 2026 → feedback ----
  await p.getByRole('navigation').getByRole('button', { name: 'Piano', exact: true }).click(); await p.waitForTimeout(500)
  await p.locator('[data-tour="plan-add"]').click(); await p.waitForTimeout(400); await p.getByRole('dialog', { name: 'Cosa vuoi aggiungere?' }).getByRole('button', { name: 'Allenamento', exact: true }).click(); await p.waitForTimeout(400)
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
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/strava-list.png` })
  ok(await pick.locator('[data-match="good"]').count() === 3 && await pick.locator('[data-match="near"]').count() === 1, 'verde per le attività del giorno, giallo per quella del giorno vicino')
  ok(/\b\d{1,2} \S+ \d{4} \d\d:\d\d/.test(await pick.innerText()), 'data nel formato della lingua: ' + (await pick.innerText()).match(/\S+ \d{1,2} \S+ \d{4} \d\d:\d\d/)?.[0])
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
  const sp = p.getByTestId('splits')
  ok(await sp.count() === 1 && /Split \(2\)/.test(await sp.innerText()), 'il main set mostra «Split (2)» (le due ripetute da 800 m)')
  await sp.locator('summary').click(); await p.waitForTimeout(200)
  ok(/800 m · 3:10 · 3:58 \/km/.test(await sp.innerText()) && /800 m · 3:12 · 4:00 \/km/.test(await sp.innerText()), 'ogni ripetuta ha distanza, tempo e passo: ' + (await sp.innerText()).replace(/\n/g, ' | '))
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/strava-detail.png` })
  ok(await p.getByTestId('strava-badge').count() >= 3, 'badge Strava sui totali e su ogni fase importata (' + await p.getByTestId('strava-badge').count() + ')')
  await p.keyboard.press('Escape'); await p.waitForTimeout(400)
  // ---- un'attività per fase (tre registrazioni separate) ----
  await p.locator('main').getByText('Ripetute del lunedì').first().click().catch(() => undefined); await p.waitForTimeout(900)
  await p.getByRole('button', { name: /Modifica feedback/ }).first().click(); await p.waitForTimeout(600)
  const fb2 = p.getByRole('dialog', { name: 'Com’è andata?' })
  await fb2.getByRole('button', { name: 'Compila da Strava' }).click(); await p.waitForTimeout(500)
  const pick2 = p.getByTestId('strava-picker')
  await pick2.getByRole('button', { name: 'Un’attività per fase' }).click(); await p.waitForTimeout(300)
  const bp = pick2.getByTestId('strava-by-phase'); const bsel = bp.getByRole('combobox')
  ok(await bsel.count() === 3 && await bp.getByRole('button', { name: 'Usa le attività scelte' }).isDisabled(), 'tre menu (uno per fase); senza scelte il tasto è spento')
  await bsel.nth(0).selectOption('3'); await bsel.nth(1).selectOption('2'); await bsel.nth(2).selectOption('4')
  await bp.getByRole('button', { name: 'Usa le attività scelte' }).click(); await p.waitForTimeout(500)
  ok(await fb2.getByRole('textbox', { name: 'Distanza (km)' }).inputValue() === '9.6', 'distanza = somma delle tre attività (9.6 km)')
  const ph2 = await fb2.getByTestId('phase-results').innerText()
  ok(/Warm up: 2 km · 12'/.test(ph2) && /Main set: 6.6 km · 38'/.test(ph2) && /Cool down: 1 km · 6'/.test(ph2), 'ogni fase ha la sua attività: ' + ph2.replace(/\n/g, ' | '))
  await fb2.getByRole('button', { name: 'Salva', exact: true }).click(); await p.waitForTimeout(600)
  ok(!seen.some((x) => /gps|heartrate/i.test(x)), 'nessun dato extra richiesto')

  // ---- potenziamento: solo le attività non di corsa, solo la durata ----
  await p.getByRole('navigation').getByRole('button', { name: 'Piano', exact: true }).click(); await p.waitForTimeout(500)
  await p.locator('[data-tour="plan-add"]').click(); await p.waitForTimeout(400); await p.getByRole('dialog', { name: 'Cosa vuoi aggiungere?' }).getByRole('button', { name: 'Allenamento', exact: true }).click(); await p.waitForTimeout(400)
  const ed3 = p.getByRole('dialog', { name: 'Nuovo allenamento' })
  await ed3.getByRole('textbox').first().fill('Palestra del lunedì')
  await ed3.getByRole('button', { name: 'Salva', exact: true }).click(); await p.waitForTimeout(700)
  await p.getByRole('button', { name: /Completa & inserisci feedback/ }).first().click({ timeout: 4000 }).catch(async () => {
    await p.locator('main').getByText('Palestra del lunedì').first().click(); await p.waitForTimeout(400)
    await p.getByRole('button', { name: /Completa & inserisci feedback/ }).first().click()
  })
  await p.waitForTimeout(500)
  const fb3 = p.getByRole('dialog', { name: 'Com’è andata?' })
  await fb3.getByRole('button', { name: 'Compila da Strava' }).click(); await p.waitForTimeout(500)
  const pk3 = p.getByTestId('strava-picker')
  ok(/Palestra serale/.test(await pk3.innerText()) && !/Ripetute al parco/.test(await pk3.innerText()), 'allenamento non di corsa: solo attività non di corsa')
  await pk3.getByText('Palestra serale').click(); await p.waitForTimeout(500)
  ok(await fb3.getByRole('textbox', { name: 'Durata (min)' }).inputValue() === '55', 'durata copiata da Strava (55 min)')
  ok(await p.getByText('La durata viene da Strava.').count() === 1, 'badge Strava sulla durata')
  await fb3.getByRole('button', { name: 'Salva', exact: true }).click(); await p.waitForTimeout(600)

  // ---- Oggi: badge Strava nell'intestazione delle sessioni importate ----
  await p.getByRole('navigation').getByRole('button', { name: 'Oggi', exact: true }).click(); await p.waitForTimeout(600)
  ok(await p.locator('[data-tour="today-card"] [data-testid="strava-badge"]').count() >= 1, 'in «Oggi» il badge Strava compare sulle sessioni importate da Strava')

  // ---- scollega ----
  await p.getByRole('button', { name: 'Impostazioni', exact: true }).first().click(); await p.waitForTimeout(600)
  if (await p.getByRole('button', { name: 'Scollega Strava' }).count() === 0) { await p.getByRole('button', { name: /^Strava/ }).click(); await p.waitForTimeout(300) }
  await p.getByRole('button', { name: 'Scollega Strava' }).click(); await p.waitForTimeout(400)
  ok(await p.getByRole('button', { name: 'Collega Strava' }).count() === 1, 'scollegato: torna «Collega Strava»')
  // ---- Worker senza Strava configurato: la sezione c'è, con la spiegazione ----
  stravaOn = false
  await p.reload(); await p.waitForSelector('text=Oggi >> visible=true')
  await p.getByRole('button', { name: 'Impostazioni', exact: true }).first().click(); await p.waitForTimeout(700)
  ok(await p.getByRole('button', { name: /^Strava/ }).count() === 1, 'senza Strava sul server la sezione compare lo stesso')
  if (await p.getByText('Strava non è ancora attivo su questo server').count() === 0) await p.getByRole('button', { name: /^Strava/ }).click()
  ok(await p.getByText(/Strava non è ancora attivo su questo server: chi gestisce/).count() === 1, 'e spiega che il server va configurato')
  ok(await p.getByRole('button', { name: 'Collega Strava' }).count() === 0, 'senza il server non c’è il tasto di collegamento')
  ok(errs.length === 0, 'nessun errore JS ' + errs.join(' | '))
  await b.close()
})().catch((e) => { console.error('ERRORE', e); process.exit(1) })
