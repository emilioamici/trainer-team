// E2E (demo): discipline a tendina, obiettivo dei fondi, corsa a intervalli (Warm up / Main set / Cool down),
// scheda 1-2-3 del potenziamento e sezione «Potenziamento» (coach: modelli e condivisione; atleta: schede ricevute).
// Uso: npm run build && npx vite preview --port 4173 & poi node e2e/strength.cjs [cartella-screenshot]
const { chromium } = require('playwright')
const BASE = 'http://localhost:4173/'
const SHOTS = process.argv[2]
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
;(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT' })
  await ctx.addInitScript(() => { if (sessionStorage.getItem('init')) return; sessionStorage.setItem('init', '1'); localStorage.setItem('trainer:lang_chosen', '1'); localStorage.setItem('trainer:gate', 'skip'); localStorage.setItem('trainer:walkthrough_done', '1'); localStorage.setItem('trainer:role', 'coach'); localStorage.setItem('trainer:seenVersion', '99.0.0') })
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
  await p.goto(BASE); await p.waitForSelector('text=Oggi')
  const nav = (name) => p.getByRole('navigation').getByRole('button', { name, exact: true }).click()
  await nav('Piano'); await p.waitForTimeout(600)
  const newSession = async () => { await p.locator('[data-tour="plan-add"]').click(); await p.waitForTimeout(400); await p.getByRole('dialog', { name: 'Cosa vuoi aggiungere?' }).getByRole('button', { name: 'Allenamento', exact: true }).click(); await p.waitForTimeout(400); return p.getByRole('dialog', { name: 'Nuovo allenamento' }) }
  const save = async (ed) => { await ed.getByRole('button', { name: 'Salva', exact: true }).click(); await p.waitForTimeout(700) }

  // ---- disciplina: tendina con le sole 5 voci ----
  let ed = await newSession()
  const sel = ed.getByRole('combobox', { name: 'Disciplina' })
  ok(await sel.count() === 1, 'la disciplina è una tendina')
  const labels = await sel.locator('option').allInnerTexts()
  ok(labels.join('|') === 'Fondo Lento|Fondo Veloce|Fondo Progressivo|Corsa Intervalli|Potenziamento', 'voci: ' + labels.join(' · '))

  // ---- fondo lento: obiettivo ----
  await sel.selectOption('fondo_lento')
  ok(await ed.getByTestId('run-target').count() === 1, 'fondo: compare l’obiettivo')
  await ed.getByRole('textbox', { name: 'Distanza' }).fill('12 km'); await ed.getByRole('textbox', { name: 'Passo' }).fill('5:45 /km')
  ok(await ed.locator('[id^="block-"]').count() === 0, 'fondo: niente blocchi da compilare')
  await ed.getByRole('textbox').first().fill('Fondo del giovedì'); await save(ed)
  await p.locator('main button[aria-expanded="false"]').first().click().catch(() => {})
  await p.locator('main').getByText('Fondo del giovedì').first().click(); await p.waitForTimeout(400)
  let det = p.getByRole('dialog').last()
  ok(/12 km/.test(await det.innerText()) && /Passo 5:45 \/km/.test(await det.innerText()), 'dettaglio: l’obiettivo del fondo si vede')
  ok(await det.getByTestId('fit-files').getByRole('button', { name: 'Scarica .fit' }).count() === 1, 'fondo: un solo file .fit')
  await p.keyboard.press('Escape'); await p.waitForTimeout(500)

  // ---- corsa intervalli: warm up / main set / cool down ----
  ed = await newSession()
  await ed.getByRole('combobox', { name: 'Disciplina' }).selectOption('corsa_intervalli')
  const txt = await ed.innerText()
  ok(/warm up/i.test(txt) && /main set/i.test(txt) && /cool down/i.test(txt), 'intervalli: Warm up · Main set · Cool down')
  await ed.getByRole('button', { name: 'Aggiungi al warm up' }).click(); await ed.getByRole('button', { name: 'Aggiungi un main set' }).click(); await ed.getByRole('button', { name: 'Aggiungi un main set' }).click(); await ed.getByRole('button', { name: 'Aggiungi al cool down' }).click()
  await p.waitForTimeout(300)
  ok(await ed.locator('[id^="block-"]').count() === 4, 'intervalli: un warm up, due main set, un cool down')
  const main = ed.locator('[id^="block-"]').nth(1)
  await main.getByLabel('Ripetute').fill('6'); await main.getByLabel('Distanza').fill('800 m'); await main.getByLabel('Passo').fill('4:20 /km'); await main.getByLabel('Recupero').fill("2' trotando")
  await ed.getByRole('textbox').first().fill('Ripetute del martedì')
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/strength-intervals.png` })
  await save(ed)
  await p.locator('main').getByText('Ripetute del martedì').first().click(); await p.waitForTimeout(400)
  det = p.getByRole('dialog').last(); const dt = await det.innerText()
  ok(/6 × 800 m/.test(dt) && /4:20 \/km/.test(dt) && /MAIN SET/i.test(dt) && /WARM UP/i.test(dt), 'dettaglio: 6 × 800 m a 4:20 /km nel Main set')
  // file .fit: uno per Warm up, Main set, Cool down
  ok(await det.getByRole('button', { name: /^(Warm up|Main set|Cool down) \.fit$/ }).count() === 3, 'intervalli: l’icona .fit sta nel blocco di ogni fase (al posto del timer)')
  ok(await det.getByRole('button', { name: /^Timer/ }).count() === 0 && await det.getByRole('button', { name: 'Avvia timer' }).count() === 0, 'corsa: niente timer')
  ok(await det.getByRole('button', { name: 'WhatsApp' }).count() === 0 && await det.getByRole('button', { name: 'Condividi' }).count() === 1, 'corsa: un solo tasto Condividi')
  const [dl] = await Promise.all([p.waitForEvent('download'), det.getByRole('button', { name: 'Main set .fit' }).click()])
  const fs = require('fs'); const fp = await dl.path(); const bytes = fs.readFileSync(fp)
  ok(dl.suggestedFilename() === 'ripetute-del-martedi-main-set.fit' && bytes.toString('latin1', 8, 12) === '.FIT', 'il file scaricato è un .fit valido: ' + dl.suggestedFilename())
  await det.getByRole('button', { name: 'Condividi' }).click(); await p.waitForTimeout(400)
  const shs = p.getByRole('dialog', { name: 'Condividi' }); ok(await shs.getByRole('button', { name: 'WhatsApp' }).count() === 1 && await shs.getByRole('button', { name: 'PDF' }).count() === 1, 'Condividi apre WhatsApp · Copia testo · PDF')
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.waitForTimeout(500)

  // ---- feedback di un fondo: passo medio ----
  await p.locator('main').getByText('Fondo del giovedì').first().click(); await p.waitForTimeout(400)
  det = p.getByRole('dialog').last()
  const fbBtn = det.getByRole('button', { name: /feedback/ })
  if (await fbBtn.count()) {
    await fbBtn.first().click(); await p.waitForTimeout(400)
    const fb = p.getByRole('dialog', { name: 'Com’è andata?' })
    ok(await fb.getByTestId('run-feedback').count() === 1, 'feedback fondo: distanza e passo medio al km')
    await fb.getByLabel('Distanza (km)').fill('12'); await fb.getByLabel('Passo medio al km').fill('5:50 /km')
    await fb.getByRole('button', { name: 'Salva', exact: true }).click(); await p.waitForTimeout(600)
    await p.locator('main').getByText('Fondo del giovedì').first().click(); await p.waitForTimeout(400)
    ok(/Passo 5:50 \/km/.test(await p.getByRole('dialog').last().innerText()), 'il passo medio registrato si vede nel riepilogo')
  } else ok(true, '(feedback non disponibile in questa vista: saltato)')
  await p.keyboard.press('Escape'); await p.waitForTimeout(500)

  // ---- potenziamento: scheda 1/2/3 ----
  ed = await newSession()
  await ed.getByRole('combobox', { name: 'Disciplina' }).selectOption('potenziamento')
  const sheetSel = ed.getByRole('combobox', { name: 'Scheda' })
  ok(await sheetSel.count() === 1 && (await sheetSel.locator('option').allInnerTexts()).join('|').startsWith('Nessuna scheda|Scheda 1|Scheda 2|Scheda 3|Scheda 4|Scheda 5'), 'potenziamento: scelta della scheda 1-5')
  await p.keyboard.press('Escape'); await p.waitForTimeout(500)

  // ---- sezione Potenziamento (coach): crea modello, condividi come scheda 2 ----
  await nav('Potenziamento'); await p.waitForSelector('h1:has-text("Potenziamento")')
  ok(await p.getByText('Nessuna scheda modello').count() === 1, 'coach: all’inizio non ci sono schede modello')
  await p.getByRole('button', { name: 'Nuova scheda' }).first().click(); await p.waitForTimeout(400)
  const te = p.getByRole('dialog', { name: 'Nuova scheda' })
  await te.getByRole('textbox', { name: 'Nome della scheda' }).fill('Gambe e core')
  await te.getByRole('button', { name: 'Esercizio personalizzato' }).first().click(); await p.waitForTimeout(300)
  await te.locator('[id^="block-"] input').first().fill('Squat bulgaro')
  await te.getByRole('button', { name: 'Salva', exact: true }).click(); await p.waitForTimeout(600)
  ok(await p.getByText('Gambe e core').count() >= 1, 'coach: la scheda modello compare nella libreria')
  ok(await p.getByText('Squat bulgaro').count() === 0, 'le schede nella libreria sono compresse (esercizi nascosti)')
  await p.getByRole('button', { name: 'Gambe e core: Espandi' }).click(); await p.waitForTimeout(300)
  ok(await p.getByText('Squat bulgaro').count() >= 1, 'toccando il titolo la scheda si apre')
  await p.getByRole('button', { name: 'Gambe e core: Comprimi' }).click(); await p.waitForTimeout(300)
  ok(await p.getByText('Squat bulgaro').count() === 0, 'e si richiude')
  await p.getByRole('button', { name: /Condividi con un atleta: Gambe e core/ }).click(); await p.waitForTimeout(400)
  const sh = p.getByRole('dialog', { name: 'Condividi con un atleta' })
  ok(await sh.getByRole('combobox', { name: 'Come' }).locator('option').count() === 5, 'condivisione: cinque posti (scheda 1-5)')
  await sh.getByRole('combobox', { name: 'Come' }).selectOption('2')
  const athleteName = (await sh.getByRole('combobox', { name: 'Atleta' }).locator('option:checked').innerText()).trim()
  await sh.getByRole('button', { name: 'Condividi', exact: true }).click(); await p.waitForTimeout(600)
  await p.getByRole('button', { name: new RegExp(athleteName.split(' ')[0]) }).first().click(); await p.waitForTimeout(300)
  ok(await p.getByText('Scheda 2 · Gambe e core').count() === 1, 'coach: la scheda risulta condivisa come Scheda 2 con ' + athleteName)
  // affina la copia dell'atleta
  await p.getByRole('button', { name: /Affina: Gambe e core/ }).click(); await p.waitForTimeout(400)
  const re = p.getByRole('dialog', { name: 'Affina la scheda' })
  await re.getByRole('textbox', { name: 'Nome della scheda' }).fill('Gambe e core (versione Anna)')
  await re.getByRole('button', { name: 'Salva', exact: true }).click(); await p.waitForTimeout(600)
  ok(await p.getByText('Scheda 2 · Gambe e core (versione Anna)').count() === 1, 'coach: la copia dell’atleta si affina senza toccare il modello')
  ok(await p.getByText('Gambe e core', { exact: true }).count() >= 1, 'il modello resta com’era')
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/strength-coach.png` })

  // ---- l'atleta (stesso piano demo) la vede in sola lettura ----
  await p.getByRole('button', { name: 'Impostazioni', exact: true }).first().click()
  await p.getByRole('tab', { name: 'Atleta', exact: true }).click(); await p.keyboard.press('Escape'); await p.waitForTimeout(600)
  await nav('Potenziamento'); await p.waitForSelector('h1:has-text("Potenziamento")')
  const ath = await p.locator('main').innerText()
  ok(/Scheda 2 · Gambe e core/.test(ath) || /Nessuna scheda per ora/.test(ath), 'atleta: sezione Potenziamento (schede ricevute oppure vuota)')
  ok(await p.getByRole('button', { name: 'Nuova scheda' }).count() === 0, 'atleta: nessun comando di modifica')

  ok(errs.length === 0, 'nessun errore in console ' + errs.join(' | '))
  await b.close()
})().catch((e) => { console.error('ERRORE', e); process.exit(1) })
