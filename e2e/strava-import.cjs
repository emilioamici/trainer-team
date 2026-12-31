// E2E (atleta, piano personale): Worker e Strava simulati con page.route. Giorno senza nulla nel piano → «Importa da Strava» →
// attività del giorno → nome e disciplina → allenamento svolto con i dati di Strava, poi il feedback (RPE, sensazioni).
// Uso: npm run build && npx vite preview --port 4173 & poi node e2e/strava-import.cjs [cartella-screenshot]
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
  let connected = true; let stravaOn = true; const seen = []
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

  // ---- Oggi vuoto (piano personale): «Importa da Strava» ----
  await p.getByRole('tab', { name: 'Il mio piano' }).click(); await p.waitForTimeout(600)
  const btn = p.getByTestId('strava-import-today')
  await btn.waitFor({ timeout: 4000 }).catch(() => undefined)
  ok(await btn.count() === 1, 'giorno senza allenamenti: in «Oggi» c’è «Importa da Strava»')
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/import-today.png` })
  await btn.click(); await p.waitForTimeout(600)
  const pick = p.getByTestId('strava-picker'); const txt = await pick.innerText()
  ok(/Ripetute al parco/.test(txt) && /Palestra serale/.test(txt) && !/Corsa di ieri/.test(txt), 'solo le attività di quel giorno, corse e non')
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/import-list.png` })
  await pick.getByRole('button', { name: /Ripetute al parco/ }).click(); await p.waitForTimeout(600)
  const im = p.getByTestId('strava-import')
  ok(await im.getByRole('textbox', { name: 'Titolo' }).inputValue() === 'Ripetute al parco', 'titolo proposto: il nome dell’attività')
  ok(await im.getByRole('combobox', { name: 'Disciplina' }).inputValue() === 'fondo_lento', 'una corsa diventa «Fondo Lento» (modificabile)')
  await im.getByRole('combobox', { name: 'Disciplina' }).selectOption('fondo_veloce')
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/import-confirm.png` })
  await im.getByRole('button', { name: 'Aggiungi', exact: true }).click(); await p.waitForTimeout(700)
  const fb = p.getByRole('dialog', { name: 'Com’è andata?' })
  ok(await fb.count() === 1, 'si apre subito il feedback')
  ok(await fb.getByRole('textbox', { name: 'Distanza (km)' }).inputValue() === '6.6', 'distanza già compilata da Strava (6.6 km)')
  ok(await fb.getByRole('textbox', { name: 'Passo medio al km' }).inputValue() === '5:41 /km', 'passo già compilato')
  await fb.getByRole('button', { name: '7', exact: true }).click()
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/import-feedback.png` })
  await fb.getByRole('button', { name: 'Salva', exact: true }).click(); await p.waitForTimeout(700)
  const card = p.locator('[data-tour="today-card"]')
  ok(await card.count() === 1 && /Ripetute al parco/.test(await card.innerText()) && /Fondo Veloce/.test(await card.innerText()), 'in «Oggi» c’è l’allenamento importato')
  ok(await card.locator('[data-testid="strava-badge"]').count() >= 1 && /Completato/.test(await card.innerText()), 'segnato come completato, con il badge Strava')
  ok(await p.getByTestId('strava-import-today').count() === 0, 'ora che il giorno ha un allenamento il tasto sparisce')
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/import-done.png` })

  // ---- Piano: logo Strava sui giorni liberi passati, non su quelli futuri né su quelli pieni ----
  await p.getByRole('navigation').getByRole('button', { name: 'Piano', exact: true }).click(); await p.waitForTimeout(600)
  const days = p.getByTestId('strava-import-day')
  const dow = (new Date().getDay() + 6) % 7 // lun = 0
  ok(await days.count() === dow, `logo Strava sui ${dow} giorni liberi già passati della settimana (${await days.count()})`)
  // settimana scorsa: tutti e 7 i giorni sono liberi e passati
  await p.getByRole('button', { name: 'Precedente', exact: true }).click(); await p.waitForTimeout(500)
  ok(await days.count() === 7, 'settimana passata vuota: logo su tutti i 7 giorni')
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/import-plan.png` })
  await days.first().click(); await p.waitForTimeout(600)
  await p.getByTestId('strava-picker').getByRole('button', { name: /Palestra serale/ }).click(); await p.waitForTimeout(600)
  ok(await p.getByTestId('strava-import').getByRole('combobox', { name: 'Disciplina' }).inputValue() === 'potenziamento', 'un’attività non di corsa diventa «Potenziamento»')
  await p.getByTestId('strava-import').getByRole('button', { name: 'Aggiungi', exact: true }).click(); await p.waitForTimeout(700)
  const fb2 = p.getByRole('dialog', { name: 'Com’è andata?' })
  ok(await fb2.getByRole('textbox', { name: 'Durata (min)' }).inputValue() === '55', 'durata da Strava (55 min)')
  await fb2.getByRole('button', { name: 'Salva', exact: true }).click(); await p.waitForTimeout(600)
  ok(await days.count() === 6 && /Completato/.test(await p.locator('main').innerText()), 'il lunedì ora ha l’allenamento completato e niente più logo')
  ok(!seen.some((x) => /\/strava\/laps \{"id":5/.test(x)), 'per le attività non di corsa non si chiedono i giri')
  ok(errs.length === 0, 'nessun errore JS ' + errs.join(' | '))
  await b.close()
})().catch((e) => { console.error('ERRORE', e); process.exit(1) })
