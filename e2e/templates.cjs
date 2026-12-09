// E2E (demo): modelli di allenamento. «Salva come modello» dal dettaglio → «Da modello» nel nuovo allenamento → elimina.
// Uso: npm run build && npx vite preview --port 4173 & poi node e2e/templates.cjs [cartella-screenshot]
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
  const newSession = async () => { await p.locator('[data-tour="plan-add"]').click(); await p.waitForTimeout(400); await p.getByRole('dialog', { name: 'Cosa vuoi aggiungere?' }).getByRole('button', { name: 'Allenamento', exact: true }).click(); await p.waitForTimeout(400); return p.getByRole('dialog', { name: 'Nuovo allenamento' }) }

  // senza modelli, nel nuovo allenamento non c'è «Da modello»
  let ed = await newSession()
  ok(await ed.getByRole('button', { name: 'Da modello' }).count() === 0, 'nessun modello salvato: «Da modello» non compare')
  await p.keyboard.press('Escape'); await p.waitForTimeout(500)

  // salva un allenamento come modello
  // i giorni passati del Piano partono chiusi: li apre tutti
  while (await p.locator('main button[aria-expanded="false"]').count()) await p.locator('main button[aria-expanded="false"]').first().click()
  await p.locator('main').getByText(/Forza funzionale/).first().click()
  let det = p.getByRole('dialog').last(); await det.getByRole('button', { name: 'Salva come modello' }).waitFor()
  await det.getByRole('button', { name: 'Salva come modello' }).click()
  const name = p.getByRole('dialog', { name: 'Salva come modello' }); await name.waitFor()
  const input = name.getByRole('textbox'); await p.waitForTimeout(300); ok((await input.inputValue()).includes('Forza funzionale'), 'il nome proposto è il titolo dell’allenamento')
  await input.fill('Modello forza prova'); await name.getByRole('button', { name: 'Salva il modello' }).click()
  await name.waitFor({ state: 'detached' }); ok(true, 'modello salvato')
  await p.keyboard.press('Escape'); await p.waitForTimeout(500)

  // lo usa in un nuovo allenamento
  ed = await newSession()
  const dm = ed.getByRole('button', { name: 'Da modello' }); ok(await dm.count() === 1, 'nel nuovo allenamento compare «Da modello»')
  await dm.click(); const picker = p.getByRole('dialog', { name: 'Da modello' }); await picker.waitFor()
  ok(await picker.getByText('Modello forza prova').count() === 1 && /\d+ blocchi/.test(await picker.innerText()), 'l’elenco mostra il modello con il numero di blocchi')
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/templates-picker.png` })
  await picker.getByText('Modello forza prova').click(); await picker.waitFor({ state: 'detached' })
  ok(await ed.getByRole('textbox').first().inputValue() === 'Modello forza prova', 'applicato: il titolo è quello del modello')
  ok(await ed.locator('[id^="block-"]').count() >= 3, 'applicato: ci sono i blocchi del modello')
  ok(await ed.getByRole('button', { name: 'Da modello' }).count() === 0, 'a form compilato «Da modello» sparisce (non sovrascrive nulla)')
  await ed.getByRole('button', { name: /Salva/ }).last().click(); await p.waitForTimeout(700)
  ok(await p.locator('main').getByText('Modello forza prova').count() >= 1, 'l’allenamento creato dal modello compare nel piano')

  // il modello resta dopo il ricaricamento (registro locale/Drive) e si elimina
  await p.reload(); await p.waitForSelector('text=Oggi'); await p.getByRole('button', { name: 'Piano' }).first().click(); await p.waitForTimeout(600)
  ed = await newSession(); ok(await ed.getByRole('button', { name: 'Da modello' }).count() === 1, 'dopo il ricaricamento il modello c’è ancora')
  await ed.getByRole('button', { name: 'Da modello' }).click(); const pk = p.getByRole('dialog', { name: 'Da modello' }); await pk.waitFor()
  await pk.getByRole('button', { name: /Elimina: Modello forza prova/ }).click()
  await p.getByRole('dialog', { name: 'Eliminare il modello?' }).getByRole('button', { name: 'Elimina' }).click(); await p.waitForTimeout(500)
  ok(await pk.getByText('Modello forza prova').count() === 0 && /Nessun modello salvato/.test(await pk.innerText()), 'eliminato: l’elenco è vuoto')
  await p.keyboard.press('Escape'); await p.waitForTimeout(400)
  ok(await ed.getByRole('button', { name: 'Da modello' }).count() === 0, 'senza modelli «Da modello» sparisce di nuovo')
  await p.keyboard.press('Escape'); await p.waitForTimeout(400)

  // (un atleta con il piano di un coach, in sola lettura, non vede «Salva come modello»: dipende da canEditPlan, come «Modifica»)
  ok(errs.length === 0, 'nessun errore in console ' + errs.join(' | '))
  await b.close()
})().catch((e) => { console.error('ERRORE', e); process.exit(1) })
