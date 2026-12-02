// E2E: tasto «Completa» a una riga e km/passo nel feedback della corsa, con statistiche in Progressi — modalità demo.
// Uso: npm run build && npx vite preview --port 4173 &  poi  node e2e/running.cjs [cartella-screenshot]
const { chromium } = require('playwright')
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT', colorScheme: 'dark' })
  await ctx.addInitScript(() => { localStorage.setItem('trainer:gate', 'skip'); localStorage.setItem('trainer:tutorial_completed', 'true'); localStorage.setItem('trainer:role', 'athlete') })
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
  await p.goto('http://localhost:4173/'); await p.waitForSelector('text=Oggi')
  // il tasto principale sta su una riga e non è alto
  const btn = p.getByRole('button', { name: 'Completa', exact: true }).first()
  const h = (await btn.boundingBox()).height
  ok(h <= 42, `«Completa» è basso (${Math.round(h)} px) e a una riga`)
  ok(await p.getByText('Completa & inserisci feedback').count() === 0, 'niente più «Completa & inserisci feedback»')
  // allenamento di corsa creato dall'editor, completato con km e passo
  await p.getByRole('navigation').getByRole('button', { name: 'Piano', exact: true }).click(); await p.waitForSelector('[aria-label="Nuovo allenamento"]')
  await p.getByRole('button', { name: 'Nuovo allenamento' }).click(); await p.waitForTimeout(800)
  const d = p.getByRole('dialog')
  await d.getByPlaceholder(/Forza funzionale/).fill('Corsa test')
  ok(await d.getByRole('button', { name: /Corsa continua/ }).count() === 1 && await d.getByRole('button', { name: /Corsa & Velocità/ }).count() === 1, 'editor: le discipline Corsa continua e Corsa & Velocità ci sono')
  await d.getByRole('button', { name: /Corsa & Velocità/ }).click()
  await d.getByRole('button', { name: 'Salva', exact: true }).click(); await p.waitForTimeout(800)
  // forza creata dall'editor: nessun campo distanza
  await p.getByRole('button', { name: 'Nuovo allenamento' }).click(); await p.waitForTimeout(800)
  await p.getByRole('dialog').getByPlaceholder(/Forza funzionale/).fill('Forza test')
  await p.getByRole('dialog').getByRole('button', { name: 'Salva', exact: true }).click(); await p.waitForTimeout(800)
  await p.getByText('Forza test').first().click(); await p.waitForTimeout(600)
  await p.getByRole('button', { name: 'Completa', exact: true }).last().click(); await p.waitForTimeout(700)
  ok(await p.getByText('Distanza (km)').count() === 0, 'forza: nessun campo distanza')
  await p.keyboard.press('Escape'); await p.waitForTimeout(500)
  await p.keyboard.press('Escape'); await p.waitForTimeout(500)
  await p.getByText('Corsa test').first().click(); await p.waitForTimeout(600)
  await p.getByRole('button', { name: 'Completa', exact: true }).last().click(); await p.waitForTimeout(700)
  ok(await p.getByText('Distanza (km)').count() === 1 && await p.getByText('Passo medio').count() === 1, 'corsa: compaiono distanza e passo')
  await p.locator('input[inputmode="decimal"]').nth(1).fill('10.5'); await p.getByPlaceholder('5:10').fill('5:20')
  await p.getByRole('button', { name: 'Salva', exact: true }).click(); await p.waitForTimeout(800)
  await p.getByRole('navigation').getByRole('button', { name: 'Progressi', exact: true }).click(); await p.waitForSelector('h1:has-text("Progressi")'); await p.waitForTimeout(600)
  ok(await p.getByText('Chilometri').count() === 1, 'Progressi: tessera Chilometri')
  ok(await p.getByText('Km a settimana (ultime 6)').count() === 1, 'Progressi: grafico dei km a settimana')
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] + '/running.png' })
  ok(errs.length === 0, 'nessun errore in console ' + errs.join(' | '))
  await b.close()
})().catch((e) => { console.error('ERRORE', e); process.exit(1) })
