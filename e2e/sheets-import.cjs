// E2E (demo coach): import delle schede di potenziamento da JSON incollato (anche dentro ```), ed export.
// Uso: npm run build && npx vite preview --port 4173 & poi node e2e/sheets-import.cjs
const { chromium } = require('playwright')
const BASE = 'http://localhost:4173/'
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
;(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT' })
  await ctx.addInitScript(() => { if (sessionStorage.getItem('init')) return; sessionStorage.setItem('init', '1'); localStorage.setItem('trainer:lang_chosen', '1'); localStorage.setItem('trainer:gate', 'skip'); localStorage.setItem('trainer:walkthrough_done', '1'); localStorage.setItem('trainer:role', 'coach'); localStorage.setItem('trainer:seenVersion', '99.0.0') })
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
  await p.goto(BASE); await p.waitForSelector('text=Oggi')
  await p.getByRole('navigation').getByRole('button', { name: 'Potenziamento', exact: true }).click()
  await p.waitForSelector('h1:has-text("Potenziamento")')
  await p.getByRole('button', { name: 'Importa', exact: true }).click(); await p.waitForTimeout(400)
  const dlg = p.getByRole('dialog', { name: 'Importa schede' })
  ok(await dlg.count() === 1, 'si apre il foglio «Importa schede»')
  const data = { sheets: [
    { name: 'Importata A · Spinta', notes: 'Da file', blocks: [{ phase: 'main', title: 'Panca piana', sets: '4', reps: '8', load: '60 kg' }] },
    { name: 'Importata B · Gambe', blocks: [{ phase: 'main', title: 'Squat', sets: '5', reps: '5' }] },
    { name: 'Vuota', blocks: [] },
  ] }
  ok(await dlg.getByRole('button', { name: 'Importa le schede' }).isDisabled(), 'senza testo il tasto è spento')
  await dlg.getByRole('textbox', { name: 'JSON delle schede' }).fill('Ecco il file:\n```json\n' + JSON.stringify(data) + '\n```')
  await dlg.getByRole('button', { name: 'Importa le schede' }).click(); await p.waitForTimeout(700)
  const main = await p.locator('main').innerText()
  ok(/Importata A · Spinta/.test(main) && /Importata B · Gambe/.test(main), 'le due schede valide sono nella libreria')
  ok(!/Vuota/.test(main), 'la scheda senza esercizi è saltata')
  await p.getByRole('button', { name: 'Importa', exact: true }).click(); await p.waitForTimeout(400)
  await p.getByRole('textbox', { name: 'JSON delle schede' }).fill('non è json')
  await p.getByRole('button', { name: 'Importa le schede' }).click(); await p.waitForTimeout(300)
  ok(/JSON valido/.test(await p.getByRole('dialog', { name: 'Importa schede' }).innerText()), 'JSON rotto: messaggio d’errore')
  const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: /^Esporta le tue schede/ }).click()])
  ok(/\.json$/.test(dl.suggestedFilename()), 'export: ' + dl.suggestedFilename())
  ok(errs.length === 0, 'nessun errore JS ' + errs.join(' | '))
  await b.close()
})()
