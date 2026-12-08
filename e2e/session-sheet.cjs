// E2E (demo coach): in un allenamento di potenziamento si lega una scheda dalla libreria (usa un posto libero) e il dettaglio la mostra.
// Uso: npm run build && npx vite preview --port 4173 & poi node e2e/session-sheet.cjs [cartella-screenshot]
const { chromium } = require('playwright')
const BASE = 'http://localhost:4173/'
const SHOTS = process.argv[2]
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
;(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT' })
  await ctx.addInitScript(() => { if (sessionStorage.getItem('init')) return; sessionStorage.setItem('init', '1'); localStorage.setItem('trainer:lang_chosen', '1'); localStorage.setItem('trainer:gate', 'skip'); localStorage.setItem('trainer:walkthrough_done', '1'); localStorage.setItem('trainer:role', 'coach'); localStorage.setItem('trainer:seenVersion', '99.0.0') })
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
  await p.goto(BASE); await p.waitForSelector('text=Oggi')
  await p.getByRole('button', { name: 'Piano' }).first().click(); await p.waitForTimeout(600)
  while (await p.locator('main button[aria-expanded="false"]').count()) await p.locator('main button[aria-expanded="false"]').first().click()
  await p.locator('main').getByText(/Forza funzionale/).first().click()
  let det = p.getByRole('dialog').last(); await det.getByRole('button', { name: 'Salva come modello' }).waitFor()
  await det.getByRole('button', { name: 'Salva come modello' }).click()
  const name = p.getByRole('dialog', { name: 'Salva come modello' }); await name.waitFor()
  await name.getByRole('textbox').fill('Scheda libreria prova'); await name.getByRole('button', { name: 'Salva il modello' }).click()
  await name.waitFor({ state: 'detached' }); await p.keyboard.press('Escape'); await p.waitForTimeout(500)

  await p.locator('[data-tour="plan-add"]').click(); await p.waitForTimeout(500)
  const ed = p.getByRole('dialog', { name: 'Nuovo allenamento' })
  await ed.getByRole('textbox').first().fill('Palestra con scheda')
  const sel = ed.getByRole('combobox', { name: 'Scheda' })
  ok(await sel.locator('optgroup option', { hasText: 'Scheda libreria prova' }).count() === 1, 'il menù «Scheda» offre le schede della libreria')
  await sel.selectOption({ label: 'Scheda libreria prova' })
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/session-sheet-editor.png` })
  await ed.getByRole('button', { name: 'Salva', exact: true }).click(); await p.waitForTimeout(700)
  await p.locator('main').getByText('Palestra con scheda').first().click(); await p.waitForTimeout(500)
  det = p.getByRole('dialog').last()
  const ref = det.getByTestId('sheet-ref')
  ok(await ref.count() === 1 && /Scheda libreria prova/.test(await ref.innerText()), 'il dettaglio mostra la scheda legata con i suoi esercizi')
  ok(errs.length === 0, 'nessun errore di pagina ' + errs.join('|'))
  await b.close()
})()
