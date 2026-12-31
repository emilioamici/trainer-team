// E2E (demo coach): un JSON di piano con "sheets" propone di importare le schede nella libreria; le sessioni non includono le schede.
// Uso: npm run build && npx vite preview --port 4173 & poi node e2e/plan-sheets.cjs
const { chromium } = require('playwright')
const BASE = 'http://localhost:4173/'
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
;(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT' })
  await ctx.addInitScript(() => { if (sessionStorage.getItem('init')) return; sessionStorage.setItem('init', '1'); localStorage.setItem('trainer:lang_chosen', '1'); localStorage.setItem('trainer:gate', 'skip'); localStorage.setItem('trainer:walkthrough_done', '1'); localStorage.setItem('trainer:role', 'coach'); localStorage.setItem('trainer:seenVersion', '99.0.0') })
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
  await p.goto(BASE); await p.waitForSelector('text=Oggi >> visible=true')
  await p.getByRole('navigation').getByRole('button', { name: 'Piano', exact: true }).click(); await p.waitForTimeout(600)
  await p.getByRole('button', { name: 'Importa / Esporta' }).click(); await p.getByRole('tab', { name: 'Importa' }).click(); await p.waitForTimeout(500)
  const json = JSON.stringify({ format: 'trainer-team-plan', version: 1, sessions: [{ date: '2026-03-02', title: 'Fondo lento', discipline: 'fondo_lento', blocks: [{ phase: 'main', title: 'Corsa' }] }], sheets: [{ name: 'Excel Scheda X', blocks: [{ phase: 'main', title: 'Panca', sets: '4', reps: '8' }] }] })
  const dlg = p.getByRole('dialog').last()
  await dlg.locator('textarea').last().fill(json); await p.waitForTimeout(300)
  ok(/1 scheda di potenziamento/.test(await dlg.innerText()), 'compare l’avviso con la scheda trovata nel file')
  await dlg.getByRole('button', { name: 'Importa anche le schede nella libreria' }).click(); await p.waitForTimeout(500)
  ok(await dlg.getByRole('button', { name: 'Importa anche le schede nella libreria' }).count() === 0, 'dopo l’import l’avviso sparisce')
  await p.keyboard.press('Escape'); await p.waitForTimeout(400)
  await p.getByRole('navigation').getByRole('button', { name: 'Potenziamento', exact: true }).click(); await p.waitForSelector('h1:has-text("Potenziamento")')
  ok(/Excel Scheda X/.test(await p.locator('main').innerText()), 'la scheda è nella libreria di potenziamento')
  ok(errs.length === 0, 'nessun errore JS ' + errs.join(' | '))
  await b.close()
})()
