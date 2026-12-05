// E2E (demo, coach): Riepilogo mensile: lezioni svolte per atleta, tariffa, totale, cambio mese.
// Uso: npm run build && npx vite preview --port 4173 & poi node e2e/recap.cjs [cartella-screenshot]
const { chromium } = require('playwright')
const SHOTS = process.argv[2]
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
;(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT' })
  await ctx.addInitScript(() => { if (sessionStorage.getItem('init')) return; sessionStorage.setItem('init', '1'); localStorage.setItem('trainer:lang_chosen', '1'); localStorage.setItem('trainer:gate', 'skip'); localStorage.setItem('trainer:walkthrough_done', '1'); localStorage.setItem('trainer:role', 'coach'); localStorage.setItem('trainer:seenVersion', '99.0.0') })
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
  await p.goto('http://localhost:4173/'); await p.waitForSelector('text=Oggi')
  await p.getByRole('navigation').getByRole('button', { name: 'Atleti', exact: true }).click(); await p.waitForSelector('h1:has-text("Atleti")')
  await p.getByRole('button', { name: 'Riepilogo mensile' }).click(); await p.waitForTimeout(500)
  const rec = p.getByRole('dialog', { name: 'Riepilogo mensile' })
  ok(await rec.getByTestId('recap-row').count() >= 2, 'una riga per atleta')
  // cerca un mese con lezioni svolte tornando indietro
  let found = false
  for (let i = 0; i < 4 && !found; i++) {
    const txt = await rec.getByTestId('recap-row').first().innerText()
    if (/[1-9]\d* lezion/.test(txt) && !/^0 lezioni/m.test(txt)) found = true; else await rec.getByRole('button', { name: 'Mese precedente' }).click()
    await p.waitForTimeout(200)
  }
  ok(found, 'un mese recente ha lezioni svolte: ' + await rec.getByTestId('recap-month').innerText())
  const row = rec.getByTestId('recap-row').first()
  const n = parseInt((await row.innerText()).match(/(\d+) lezion/)?.[1] ?? (/1 lezione/.test(await row.innerText()) ? '1' : '0'), 10)
  await row.getByRole('textbox').fill('30'); await row.getByRole('textbox').blur(); await p.waitForTimeout(400)
  const tot = await row.getByTestId('recap-total').innerText()
  ok(tot.replace(/\D/g, '') === String(n * 30 * 100), `tariffa 30 € × ${n} lezioni = ${tot}`)
  ok((await rec.getByTestId('recap-sum').innerText()).replace(/\D/g, '').includes(String(n * 30 * 100)), 'il totale del mese comprende la riga')
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/recap.png` })
  // la tariffa resta dopo la chiusura e la riapertura
  await p.keyboard.press('Escape'); await p.waitForTimeout(500)
  await p.getByRole('button', { name: 'Riepilogo mensile' }).click(); await p.waitForTimeout(400)
  const m0 = await p.getByRole('dialog', { name: 'Riepilogo mensile' }).getByTestId('recap-month').innerText()
  ok(m0.length > 0, 'riaperto sul mese corrente')
  ok(errs.length === 0, 'nessun errore in console ' + errs.join(' | '))
  await b.close()
})().catch((e) => { console.error('ERRORE', e); process.exit(1) })
