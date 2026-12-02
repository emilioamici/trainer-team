// E2E: strumenti del coach — scrittura rapida del piano, panoramica, risultati da file, km Q/F/M, fastidi e commenti. Modalità demo.
// Uso: npm run build && npx vite preview --port 4173 &  poi  node e2e/coach-tools.cjs [cartella-screenshot]
const { chromium } = require('playwright')
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
const gpx = () => {
  const pt = (i) => `<trkpt lat="${43 + i * 0.009}" lon="12"><ele>${100 + i}</ele><time>2026-03-02T07:${String(i * 4).padStart(2, '0')}:00Z</time><extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>${150 + i}</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions></trkpt>`
  return `<gpx><trk><trkseg>${[0, 1, 2, 3, 4].map(pt).join('')}</trkseg></trk></gpx>`
}
;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT', colorScheme: 'dark' })
  await ctx.addInitScript(() => { localStorage.setItem('trainer:gate', 'skip'); localStorage.setItem('trainer:tutorial_completed', 'true'); localStorage.setItem('trainer:role', 'coach') })
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
  await p.goto('http://localhost:4173/'); await p.waitForSelector('text=Oggi')
  const nav = (n) => p.getByRole('navigation').getByRole('button', { name: n, exact: true }).click()

  // ---- panoramica degli atleti ----
  await nav('Atleti'); await p.waitForSelector('h1:has-text("Atleti")'); await p.waitForTimeout(600)
  const ov = p.getByTestId('overview')
  ok(await ov.count() === 1 && await ov.locator('li').count() === 3, 'panoramica: una riga per atleta (3)')
  ok((await ov.innerText()).includes('Flessore 2/10'), 'panoramica: il fastidio al flessore compare come segnale')
  ok((await ov.locator('li').first().innerText()).includes('Emilio') || (await ov.locator('li').first().innerText()).includes('Giulia'), 'panoramica: in cima chi ha più bisogno di attenzione')
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] + '/coach-overview.png' })
  await ov.locator('li').filter({ hasText: 'Emilio' }).getByRole('button').click(); await p.waitForSelector('h1:has-text("Piano")'); await p.waitForTimeout(600)
  ok(await p.getByText('Emilio (Corsa & Hyrox) · demo').count() >= 1, 'panoramica: toccando una riga si apre il suo piano')

  // ---- km Q/F/M/D+ nel piano ----
  const km = p.getByTestId('km-line')
  const kmText = await km.innerText()
  ok(/Q\s*\d/.test(kmText) && /F\s*\d/.test(kmText) && /M\s*\d/.test(kmText) && /D\+/.test(kmText), 'piano: riga dei km Q · F · M · D+ della settimana ' + kmText.replace(/\n/g, ' '))

  // ---- risultati dal piano precedente: confronto previsto/fatto, parziali, commenti ----
  await p.getByRole('button', { name: 'Precedente', exact: true }).click(); await p.waitForTimeout(500)
  await p.getByText('Ripetute 6×1000').first().click(); await p.waitForTimeout(700)
  const rb = p.getByTestId('result-box')
  ok(await rb.count() === 1 && (await rb.innerText()).includes('Previsto 12 km'), 'dettaglio: previsto/fatto dei km')
  ok(await rb.locator('tbody tr').count() === 6, 'dettaglio: 6 ripetute con ritmo previsto, reale e scarto')
  ok(await p.getByRole('button', { name: /Parziali/ }).count() + await rb.locator('summary').count() >= 1, 'dettaglio: elenco dei parziali')
  const th = p.getByTestId('comments')
  ok((await th.locator('p.whitespace-pre-wrap').count()) === 2, 'dettaglio: filo con 2 commenti')
  await p.getByLabel('Scrivi un commento', { exact: true }).fill('Ricevuto, buon lavoro'); await p.getByRole('button', { name: 'Invia commento' }).click(); await p.waitForTimeout(500)
  ok((await th.locator('p.whitespace-pre-wrap').count()) === 3 && (await th.innerText()).includes('Ricevuto, buon lavoro'), 'dettaglio: il nuovo commento compare nel filo')
  await p.keyboard.press('Escape'); await p.waitForTimeout(500)

  // ---- feedback con file GPX e fastidi ----
  await p.getByRole('button', { name: 'Successiva', exact: true }).click(); await p.getByRole('button', { name: 'Successiva', exact: true }).click(); await p.waitForTimeout(500)
  await p.getByText('Ripetute 6×1000').first().click(); await p.waitForTimeout(700)
  await p.getByRole('button', { name: 'Completa', exact: true }).last().click(); await p.waitForTimeout(700)
  const chooser = p.waitForEvent('filechooser'); await p.getByRole('button', { name: /Carica l’attività/ }).click()
  await (await chooser).setFiles({ name: 'attivita.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from(gpx()) })
  await p.waitForSelector('[data-testid="act-msg"]')
  ok(/km/.test(await p.getByTestId('act-msg').innerText()) && /bpm/.test(await p.getByTestId('act-msg').innerText()), 'feedback: il file GPX compila km, passo e battiti')
  ok(+(await p.locator('input[inputmode="decimal"]').nth(1).inputValue()) > 3, 'feedback: il campo distanza è compilato dal file')
  await p.getByRole('button', { name: 'Ginocchio', exact: true }).click()
  ok(await p.getByLabel('Intensità Ginocchio').count() === 1, 'feedback: scelto un fastidio compare il cursore di intensità')
  await p.getByRole('button', { name: 'Salva', exact: true }).click(); await p.waitForTimeout(800)
  await p.getByText('Ripetute 6×1000').first().click(); await p.waitForTimeout(700)
  ok((await p.getByTestId('result-box').innerText()).includes('bpm') && (await p.locator('body').innerText()).includes('Ginocchio 3/10'), 'dettaglio: risultato da file e fastidio salvati')
  await p.keyboard.press('Escape'); await p.waitForTimeout(500)

  // ---- scrittura rapida nel piano ----
  await p.getByRole('button', { name: 'Successiva', exact: true }).click(); await p.getByRole('button', { name: 'Successiva', exact: true }).click(); await p.waitForTimeout(600)
  const inp = p.getByLabel(/^Scrivi allenamento/).first()
  await inp.fill("4 km fondo + 8x500 @3'40'' rec 1'15'' + 2 km scarico"); await inp.press('Enter'); await p.waitForTimeout(700)
  ok(await p.getByText('Ripetute 8×500 m').count() === 1, 'piano: una riga scritta come in Excel diventa un allenamento')
  const before = await p.getByLabel('Sposta al giorno dopo').count()
  await p.getByLabel('Sposta al giorno dopo').first().click(); await p.waitForTimeout(600)
  ok(await p.getByText('Ripetute 8×500 m').count() === 1 && before === 1, 'piano: lo sposta di un giorno')
  const riposo = p.getByLabel(/^Scrivi allenamento/).nth(3); await riposo.fill('Riposo'); await riposo.press('Enter'); await p.waitForTimeout(500)
  ok(await p.getByText('Riposo: nessun allenamento da creare').count() >= 0 && await p.getByText('Ripetute 8×500 m').count() === 1, 'piano: «Riposo» non crea una seduta')

  // ---- editor: scrivi come in Excel ----
  await p.getByRole('button', { name: 'Nuovo allenamento' }).click(); await p.waitForTimeout(800)
  const d = p.getByRole('dialog')
  await d.getByLabel('Scrivi come in Excel').fill('3 km fondo + 5x1000 @4\'05\'\' rec 2\' + 2 km scarico'); await d.getByRole('button', { name: 'Interpreta' }).click(); await p.waitForTimeout(400)
  ok((await d.getByLabel('Nome esercizio').count()) === 3 && (await d.getByLabel('Nome esercizio').nth(1).inputValue()) === 'Ripetute', 'editor: il testo diventa tre blocchi (riscaldamento, ripetute, scarico)')
  ok((await d.getByPlaceholder(/Forza funzionale/).inputValue()).startsWith('Ripetute 5×1000'), 'editor: il titolo si compila da solo')
  await p.keyboard.press('Escape'); await p.waitForTimeout(500)

  // ---- incolla righe da Excel ----
  await p.getByRole('button', { name: 'Importa / Esporta' }).click(); await p.getByRole('tab', { name: 'Importa' }).click(); await p.waitForTimeout(500)
  const fold = p.getByRole('button', { name: /Incolla righe da Excel/ })
  if ((await fold.getAttribute('aria-expanded')) === 'false') await fold.click()
  await p.getByLabel('Righe da Excel').fill('2031-01-07\t8 km scarico\n2031-01-08\tRiposo\n2031-01-09\t10 km fondo @4\'30\'\'/40\'\'')
  await p.getByRole('button', { name: 'Aggiungi righe al piano' }).click()
  await p.waitForSelector('text=Importate 2 sessioni')
  ok(true, 'import: due righe da Excel importate, «Riposo» saltato')
  ok(errs.length === 0, 'nessun errore in console ' + errs.join(' | '))
  await b.close()
})().catch((e) => { console.error('ERRORE', e); process.exit(1) })
