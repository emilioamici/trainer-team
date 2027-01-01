// E2E: invito all'installazione (banner in «Oggi» dalla 2ª apertura + riga in Impostazioni): Android con l'evento del browser simulato,
// iPhone con le istruzioni, computer e app già installata senza invito. Uso: npm run build && npx vite preview --port 4173 & poi node e2e/install.cjs
const { chromium, devices } = require('playwright')
const BASE = 'http://localhost:4173/'
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
const ctxFor = async (b, dev, { visits, standalone } = {}) => {
  const ctx = await b.newContext({ ...dev, locale: 'it-IT' })
  await ctx.addInitScript(([v, st]) => {
    if (!sessionStorage.getItem('init')) { sessionStorage.setItem('init', '1'); localStorage.setItem('trainer:lang_chosen', '1'); localStorage.setItem('trainer:gate', 'skip'); localStorage.setItem('trainer:walkthrough_done', '1'); localStorage.setItem('trainer:role', 'coach'); localStorage.setItem('trainer:seenVersion', '99.0.0'); if (v !== null) localStorage.setItem('trainer:visits', String(v)) }
    if (st) { const mm = window.matchMedia.bind(window); window.matchMedia = (q) => (/display-mode:\s*standalone/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false } : mm(q)) }
  }, [visits ?? null, !!standalone])
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
  await p.goto(BASE); await p.waitForSelector('text=Oggi >> visible=true'); await p.waitForTimeout(500)
  return { ctx, p, errs }
}
const banner = (p) => p.getByRole('note').filter({ hasText: 'Aggiungi Training Plan alla schermata Home' })
;(async () => {
  const b = await chromium.launch()

  // prima apertura (Android): nessun invito, c'è già il tour
  let { ctx, p } = await ctxFor(b, devices['Pixel 7'], { visits: 0 })
  ok(await banner(p).count() === 0, 'prima apertura: nessun invito')
  await ctx.close()

  // seconda apertura, Android: invito con «Come fare»; poi arriva l'evento del browser → «Installa»
  ;({ ctx, p } = await ctxFor(b, devices['Pixel 7'], { visits: 1 }))
  ok(await banner(p).count() === 1, 'Android, seconda apertura: compare l’invito')
  ok(await banner(p).getByRole('button', { name: 'Come fare' }).count() === 1, 'senza l’evento del browser: «Come fare»')
  await banner(p).getByRole('button', { name: 'Come fare' }).click()
  const sheet = p.getByRole('dialog', { name: 'Aggiungi alla schermata Home' }); await sheet.waitFor()
  ok(await sheet.locator('[role=tab][aria-selected=true]').innerText() === 'Android' && /Chrome/.test(await sheet.innerText()), 'le istruzioni partono dalla scheda Android')
  ok(/parte da zero/.test(await sheet.innerText()), 'avvisa che su iPhone l’app sulla Home parte da zero')
  await sheet.getByRole('button', { name: 'Chiudi' }).last().click(); await sheet.waitFor({ state: 'detached' })
  await p.evaluate(() => { const ev = new Event('beforeinstallprompt'); ev.prompt = async () => { window.__prompted = (window.__prompted || 0) + 1 }; ev.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(ev) })
  ok(await banner(p).getByRole('button', { name: 'Installa' }).count() === 1, 'con l’evento del browser: «Installa»')
  await p.getByRole('button', { name: 'Impostazioni', exact: true }).first().click()
  const st = p.getByRole('dialog').last()
  ok(await st.getByText('Aggiungi alla schermata Home').count() >= 1 && await st.getByRole('button', { name: 'Installa' }).count() === 1, 'Impostazioni: c’è la riga «Aggiungi alla schermata Home» con «Installa»')
  await st.getByRole('button', { name: 'Installa' }).click(); await p.waitForTimeout(300)
  ok(await p.evaluate(() => window.__prompted) === 1, '«Installa» mostra la finestra di installazione del browser')
  ok(await st.getByRole('button', { name: 'Come fare' }).count() === 1, 'dopo l’installazione l’evento è consumato (torna «Come fare»)')
  await p.keyboard.press('Escape'); await p.waitForTimeout(400)
  await banner(p).getByRole('button', { name: 'Chiudi' }).click()
  ok(await banner(p).count() === 0, 'la X chiude l’invito')
  await p.reload(); await p.waitForSelector('text=Oggi >> visible=true'); await p.waitForTimeout(500)
  ok(await banner(p).count() === 0, 'dopo il ricaricamento l’invito resta chiuso')
  await ctx.close()

  // iPhone: istruzioni dalla scheda iPhone
  ;({ ctx, p } = await ctxFor(b, devices['iPhone 13'], { visits: 1 }))
  await banner(p).getByRole('button', { name: 'Come fare' }).click()
  const s2 = p.getByRole('dialog', { name: 'Aggiungi alla schermata Home' }); await s2.waitFor()
  ok(await s2.locator('[role=tab][aria-selected=true]').innerText() === 'iPhone e iPad' && /Safari/.test(await s2.innerText()), 'iPhone: le istruzioni partono dalla scheda iPhone e iPad (Safari)')
  await ctx.close()

  // computer senza invito del browser: niente invito né riga in Impostazioni
  ;({ ctx, p } = await ctxFor(b, { viewport: { width: 1280, height: 800 } }, { visits: 5 }))
  ok(await banner(p).count() === 0, 'computer: nessun invito')
  await p.getByRole('button', { name: 'Impostazioni', exact: true }).first().click()
  ok(await p.getByRole('dialog').last().getByText('Aggiungi alla schermata Home').count() === 0, 'computer: nessuna riga in Impostazioni')
  await ctx.close()

  // app già installata (standalone): nessun invito
  ;({ ctx, p } = await ctxFor(b, devices['Pixel 7'], { visits: 5, standalone: true }))
  ok(await banner(p).count() === 0, 'app già installata: nessun invito')
  await ctx.close(); await b.close()
})().catch((e) => { console.error('ERRORE', e); process.exit(1) })
