// E2E: la prima cosa che si vede è la scelta della lingua, prima dell'accesso (e prima del tour).
// Uso: npm run build && npx vite preview --port 4173 &  poi  node e2e/lang-first.cjs [cartella-screenshot]
const { chromium } = require('playwright')
const BASE = 'http://localhost:4173/'
const SHOTS = process.argv[2]
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
;(async () => {
  const b = await chromium.launch()
  const langDlg = (p) => p.getByRole('dialog', { name: 'Lingua / Language' })
  const gateDlg = (p) => p.getByRole('heading', { name: /^(Il tuo allenamento|Your training)$/ }) // schermata di benvenuto (mascotte + accesso Google)

  // 1) dispositivo inglese: la lingua è la prima schermata, in cima English; l'accesso non si vede ancora
  let ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-GB' })
  let p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
  await p.goto(BASE); await langDlg(p).waitFor({ timeout: 8000 })
  ok(true, 'prima apertura: compare la scelta della lingua')
  ok(await gateDlg(p).count() === 0, 'la schermata di accesso non c’è ancora')
  ok((await langDlg(p).getByRole('button').first().innerText()).includes('English'), 'dispositivo inglese: English è la prima opzione')
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/lang-first.png` })
  await langDlg(p).getByRole('button', { name: /Italiano/ }).click()
  await langDlg(p).waitFor({ state: 'detached' })
  await gateDlg(p).waitFor()
  ok(await p.getByText('Il tuo allenamento', { exact: true }).count() > 0, 'scelto Italiano: l’accesso è in italiano anche su un dispositivo inglese')
  await p.reload(); await p.waitForTimeout(1200)
  ok(await langDlg(p).count() === 0, 'dopo il ricaricamento la scelta non viene richiesta di nuovo')
  ok(await p.getByText('Il tuo allenamento', { exact: true }).count() > 0, 'la lingua scelta resta')
  ok(errs.length === 0, 'nessun errore in console ' + errs.join(' | '))
  await ctx.close()

  // 2) dispositivo italiano: Italiano in cima; scelgo English
  ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT' })
  p = await ctx.newPage(); await p.goto(BASE); await langDlg(p).waitFor()
  ok((await langDlg(p).getByRole('button').first().innerText()).includes('Italiano'), 'dispositivo italiano: Italiano è la prima opzione')
  await langDlg(p).getByRole('button', { name: /English/ }).click()
  await gateDlg(p).waitFor()
  ok(await p.getByText('Your training', { exact: true }).count() > 0, 'scelto English: l’accesso è in inglese')
  await ctx.close()

  // 3) demo già scelta ma lingua no: prima la lingua, il tour parte solo dopo
  ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT' })
  await ctx.addInitScript(() => { localStorage.setItem('trainer:gate', 'skip') })
  p = await ctx.newPage(); await p.goto(BASE); await langDlg(p).waitFor()
  await p.waitForTimeout(1500)
  ok(await p.getByRole('dialog', { name: /Tour guidato|Guided tour/ }).count() === 0, 'il tour non parte sotto la scelta della lingua')
  await langDlg(p).getByRole('button', { name: /Italiano/ }).click()
  await p.getByRole('dialog', { name: 'Tour guidato' }).waitFor({ timeout: 8000 })
  ok(true, 'scelta la lingua, parte il tour')
  await ctx.close()

  // 4) chi aveva già una lingua impostata non vede la schermata
  ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT' })
  await ctx.addInitScript(() => { localStorage.setItem('trainer:lang', 'en') })
  p = await ctx.newPage(); await p.goto(BASE); await p.waitForTimeout(1500)
  ok(await langDlg(p).count() === 0, 'lingua già impostata in precedenza: la schermata non compare')
  await ctx.close(); await b.close()
})().catch((e) => { console.error('ERRORE', e); process.exit(1) })
