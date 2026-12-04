// E2E (demo, nessun account): PDF da stampare (piano, settimana, con feedback, registro presenze, singolo allenamento) e condivisione
// dell'allenamento (WhatsApp, copia del testo). Serve poppler (pdftotext/pdfinfo). Uso: npm run build && npx vite preview --port 4173 & poi node e2e/export-pdf.cjs
const { chromium, devices } = require('playwright')
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const BASE = 'http://localhost:4173/'
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
const inspect = (path) => ({
  head: fs.readFileSync(path).subarray(0, 5).toString('latin1'),
  pages: Number((execFileSync('pdfinfo', [path]).toString().match(/Pages:\s+(\d+)/) || [])[1]),
  size: (execFileSync('pdfinfo', [path]).toString().match(/Page size:\s+([\d.]+) x ([\d.]+)/) || []).slice(1, 3).map(Number),
  text: execFileSync('pdftotext', ['-layout', path, '-']).toString(),
})
async function open(b, dev, opts = {}) {
  const ctx = await b.newContext({ ...dev, locale: opts.locale || 'it-IT', acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] })
  await ctx.route('https://wa.me/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'ok' }))
  await ctx.addInitScript(() => { if (sessionStorage.getItem('init')) return; sessionStorage.setItem('init', '1'); localStorage.setItem('trainer:lang_chosen', '1'); localStorage.setItem('trainer:gate', 'skip'); localStorage.setItem('trainer:walkthrough_done', '1'); localStorage.setItem('trainer:role', 'coach'); localStorage.setItem('trainer:seenVersion', '99.0.0') })
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
  await p.goto(BASE); await p.waitForSelector('text=/^(Oggi|Today)$/')
  if (opts.locale === 'en-GB') { await p.evaluate(() => localStorage.setItem('trainer:lang', 'en')); await p.reload(); await p.waitForSelector('text=Today') }
  return { ctx, p, errs }
}
const openExport = async (p, en) => {
  await p.getByRole('button', { name: en ? 'Groups' : 'Gruppi' }).first().click(); await p.waitForSelector('[data-tour="team-card"]')
  await p.getByRole('button', { name: en ? /Import \/ Export/ : 'Importa / Esporta' }).click()
  return p.getByRole('dialog').last()
}
const download = async (p, click) => { const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 25000 }), click()]); return { dl, path: await dl.path() } }
;(async () => {
  const b = await chromium.launch()
  // ---- computer: piano intero ----
  let { ctx, p, errs } = await open(b, { viewport: { width: 1280, height: 900 } })
  let sheet = await openExport(p)
  const make = sheet.getByRole('button', { name: 'Crea il PDF del piano' })
  ok(await make.isEnabled(), 'computer: il pulsante «Crea il PDF del piano» c’è ed è attivo')
  let r = await download(p, () => make.click()); let x = inspect(r.path)
  ok(/-piano\.pdf$/.test(r.dl.suggestedFilename()) && x.head === '%PDF-', `piano intero: file «${r.dl.suggestedFilename()}» è un PDF`)
  const fullPages = x.pages
  ok(fullPages >= 2 && /Forza funzionale/.test(x.text) && /Pagina 1 di/.test(x.text) && /Settimana 3/.test(x.text), `piano intero: ${fullPages} pagine, allenamenti, settimane e numeri di pagina`)
  ok(!/FEEDBACK/.test(x.text), 'piano intero senza feedback: nessun riquadro «Feedback»')
  // ---- questa settimana ----
  await sheet.getByRole('tab', { name: 'Questa settimana' }).click()
  r = await download(p, () => make.click()); x = inspect(r.path)
  ok(/-settimana-\d{4}-\d{2}-\d{2}\.pdf$/.test(r.dl.suggestedFilename()), `settimana: file «${r.dl.suggestedFilename()}»`)
  ok(x.pages < fullPages && /1 settimana/.test(x.text) && !/Settimana 2/.test(x.text), `settimana: ${x.pages} pagine (meno del piano intero), una sola settimana`)
  // ---- con feedback ----
  await sheet.getByRole('tab', { name: 'Tutto il piano' }).click()
  await sheet.getByRole('switch', { name: 'Includi feedback e RPE' }).click()
  r = await download(p, () => make.click()); x = inspect(r.path)
  ok(/FEEDBACK/.test(x.text) && /RPE \d+\/10/.test(x.text) && /Svolti \d+ su \d+/.test(x.text) && /RPE medio/.test(x.text), 'con feedback: riquadri «Feedback», RPE e riepilogo «Svolti x su y · RPE medio»')
  // ---- registro presenze (solo gruppi) ----
  const att = sheet.getByRole('button', { name: 'Crea il registro presenze' })
  ok(await att.count() === 1, 'gruppo: c’è «Crea il registro presenze»')
  r = await download(p, () => att.click()); x = inspect(r.path)
  ok(/-presenze\.pdf$/.test(r.dl.suggestedFilename()) && x.head === '%PDF-' && x.size[0] > x.size[1], `registro presenze: PDF orizzontale (${x.size.join('×')} pt)`)
  ok(/REGISTRO PRESENZE/.test(x.text) && /Matteo B\./.test(x.text) && /Presenza media/.test(x.text) && /15\/15/.test(x.text), 'registro presenze: componenti, totali e presenza media')
  ok(errs.length === 0, 'computer: nessun errore in console ' + errs.join(' | '))
  await ctx.close()

  // ---- atleta individuale: niente registro presenze ----
  ;({ ctx, p, errs } = await open(b, { viewport: { width: 1280, height: 900 } }))
  await p.getByRole('button', { name: 'Atleti' }).first().click(); await p.waitForSelector('[data-tour="team-card"]'); await p.waitForTimeout(800)
  await p.getByRole('button', { name: 'Importa / Esporta' }).click(); sheet = p.getByRole('dialog').last()
  await p.waitForTimeout(600) // il pannello passa un istante dal piano precedente all'atleta scelto
  ok(await sheet.getByRole('button', { name: 'Crea il registro presenze' }).count() === 0, 'atleta individuale: nessun registro presenze (è solo per i gruppi)')
  await ctx.close()

  // ---- singolo allenamento + condivisione ----
  ;({ ctx, p, errs } = await open(b, { viewport: { width: 1280, height: 900 } }))
  await p.getByRole('button', { name: 'Piano' }).first().click(); await p.waitForTimeout(600)
  // i giorni passati del Piano partono chiusi: li apre tutti
  while (await p.locator('main button[aria-expanded="false"]').count()) await p.locator('main button[aria-expanded="false"]').first().click()
  await p.locator('main').getByText(/Forza funzionale|Prevenzione|Agilità/).first().click()
  const det = p.getByRole('dialog').last(); await det.getByRole('button', { name: 'WhatsApp' }).waitFor()
  const popupP = ctx.waitForEvent('page', { timeout: 8000 })
  await det.getByRole('button', { name: 'WhatsApp' }).click()
  const popup = await popupP.catch(() => null)
  const u = popup ? popup.url() : ''
  ok(/^https:\/\/wa\.me\/\?text=/.test(u), 'WhatsApp: si apre wa.me con il testo')
  const sent = decodeURIComponent(u.split('?text=')[1] || '')
  ok(/^\*.+\*\n/.test(sent) && /\*(RISCALDAMENTO|BLOCCO CENTRALE)\*/.test(sent) && /FM Coach · fm-coach\.it$/.test(sent), 'WhatsApp: testo con titolo in grassetto, fasi e firma')
  await det.getByRole('button', { name: 'Copia testo' }).click(); await p.waitForTimeout(300)
  const clip = await p.evaluate(() => navigator.clipboard.readText())
  ok(clip === sent, '«Copia testo»: negli appunti lo stesso testo di WhatsApp')
  r = await download(p, () => det.getByRole('button', { name: 'PDF', exact: true }).click()); x = inspect(r.path)
  ok(/-allenamento-\d{4}-\d{2}-\d{2}\.pdf$/.test(r.dl.suggestedFilename()) && x.pages === 1 && !/Settimana/.test(x.text), `singolo allenamento: ${r.dl.suggestedFilename()}, una pagina, senza intestazione di settimana`)
  ok(errs.length === 0, 'condivisione: nessun errore in console ' + errs.join(' | ')); await ctx.close()

  // ---- inglese ----
  ;({ ctx, p, errs } = await open(b, { viewport: { width: 1280, height: 900 } }, { locale: 'en-GB' }))
  sheet = await openExport(p, true)
  r = await download(p, () => sheet.getByRole('button', { name: 'Create the plan PDF' }).click()); x = inspect(r.path)
  ok(/Training plan/i.test(x.text) && /Week 1/.test(x.text) && /Page 1 of/.test(x.text), 'inglese: il PDF è in inglese (Training plan, Week 1, Page 1 of …)')
  await ctx.close()

  // ---- iPhone: secondo tocco ----
  ;({ ctx, p, errs } = await open(b, devices['iPhone 13']))
  sheet = await openExport(p)
  await sheet.getByRole('button', { name: 'Crea il PDF del piano' }).click()
  const ready = sheet.getByRole('button', { name: /Il PDF è pronto/ }); await ready.waitFor({ timeout: 25000 })
  ok(true, 'iPhone: dopo la preparazione compare «Il PDF è pronto · Salva o condividi il PDF»')
  r = await download(p, () => ready.click())
  ok(inspect(r.path).head === '%PDF-', 'iPhone: il secondo tocco consegna il PDF')
  ok(errs.length === 0, 'iPhone: nessun errore in console ' + errs.join(' | '))
  await ctx.close(); await b.close()
})().catch((e) => { console.error('ERRORE', e); process.exit(1) })
