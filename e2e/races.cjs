// E2E: gare e obiettivi — prossima gara, conto alla rovescia, primati, tempo ufficiale contro obiettivo. Modalità demo.
// Uso: npm run build && npx vite preview --port 4173 &  poi  node e2e/races.cjs [cartella-screenshot]
const { chromium } = require('playwright')
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT', colorScheme: 'dark' })
  await ctx.addInitScript(() => { localStorage.setItem('trainer:gate', 'skip'); localStorage.setItem('trainer:tutorial_completed', 'true'); localStorage.setItem('trainer:role', 'coach') })
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
  await p.goto('http://localhost:4173/'); await p.waitForSelector('text=Oggi')
  const nav = (n) => p.getByRole('navigation').getByRole('button', { name: n, exact: true }).click()

  // prossima gara in Oggi
  const nr = p.getByTestId('next-race')
  ok(await nr.count() === 1 && (await nr.innerText()).includes('Mezza Maratona') && /\d/.test(await nr.innerText()), 'Oggi: riquadro «Prossima gara» con conto alla rovescia')
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] + '/races-today.png' })

  // Atleti: la gara compare nella panoramica
  await nav('Atleti'); await p.waitForSelector('h1:has-text("Atleti")'); await p.waitForTimeout(600)
  ok((await p.getByTestId('overview').innerText()).includes('Mezza Maratona'), 'panoramica: prossima gara dell’atleta')

  // Piano: gare e primati
  await nav('Piano'); await p.waitForSelector('h1:has-text("Piano")'); await p.waitForTimeout(600)
  const fold = p.getByRole('button', { name: /Gare e primati/ })
  if ((await fold.getAttribute('aria-expanded')) === 'false') await fold.click()
  const pb = p.getByTestId('pb-table')
  ok((await pb.innerText()).includes('10 km') && (await pb.innerText()).includes('39:38'), 'primati: 10 km in 39:38 (il migliore dei due)')
  ok(await p.getByTestId('races-panel').getByText('Corsa dei Borghi').count() === 1 && await p.getByTestId('races-panel').getByText('primato').count() === 1, 'risultati: due gare corse, una segnata come primato')
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] + '/races-panel.png' })

  // scrittura rapida: «Nome (10km)» crea una gara
  const inp = p.getByLabel(/^Scrivi allenamento/).first()
  await inp.fill('Strafoligno (10km)'); await inp.press('Enter'); await p.waitForTimeout(700)
  ok(await p.getByText('Gara 10 km').count() >= 1 && await p.getByText('Strafoligno').count() >= 1, 'piano: «Strafoligno (10km)» diventa una gara da 10 km')

  // editor: gara con obiettivo, poi tempo ufficiale
  await p.getByRole('button', { name: 'Nuovo allenamento' }).click(); await p.waitForTimeout(800)
  const d = p.getByRole('dialog')
  await d.getByPlaceholder(/Forza funzionale/).fill('Gara test')
  await d.getByRole('switch', { name: 'È una gara' }).click()
  await d.getByRole('button', { name: '10 km', exact: true }).click()
  await d.getByLabel('Tempo obiettivo').fill('40:00')
  await d.getByRole('button', { name: 'Salva', exact: true }).click(); await p.waitForTimeout(800)
  await nav('Oggi'); await p.waitForTimeout(500)
  ok((await p.getByTestId('next-race').innerText()).includes('Gara test') && (await p.getByTestId('next-race').innerText()).includes('40:00'), 'Oggi: la gara creata compare con l’obiettivo (40:00, 4:00 /km)')
  await p.getByTestId('next-race').click(); await p.waitForTimeout(700)
  await p.getByRole('button', { name: 'Completa', exact: true }).last().click(); await p.waitForTimeout(700)
  await p.getByLabel('Tempo ufficiale', { exact: true }).fill('39:20')
  await p.getByRole('button', { name: 'Salva', exact: true }).click(); await p.waitForTimeout(800)
  await nav('Piano'); await p.waitForTimeout(500)
  const pb2 = await p.getByTestId('pb-table').innerText()
  ok(pb2.includes('39:20'), 'dopo la gara il primato sui 10 km diventa 39:20')
  await p.getByTestId('races-panel').getByRole('button', { name: /Gara test/ }).first().click(); await p.waitForTimeout(700)
  ok((await p.getByTestId('race-result').innerText()).includes('39:20') && (await p.getByTestId('race-result').innerText()).includes('0:40'), 'dettaglio: tempo ufficiale e scarto dall’obiettivo (−0:40)')
  ok(errs.length === 0, 'nessun errore in console ' + errs.join(' | '))
  await b.close()
})().catch((e) => { console.error('ERRORE', e); process.exit(1) })
