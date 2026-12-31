// E2E (coach, demo): Excel con foglio programma + schede «GIORNO N» letto sul dispositivo da «Converti con l’AI», senza chiamare l'AI; template scaricabile.
// L'xlsx è scritto a mano (stessa struttura dei programmi dei coach). Worker simulato: si controlla che /ai/import non venga chiamato.
// Uso: npm run build && npx vite preview --port 4173 & poi node e2e/excel-local.cjs [cartella-screenshot]
const { chromium } = require('playwright')
const { strToU8, zipSync } = require('fflate')
const SHOTS = process.argv[2]
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
const W = 'https://worker.test'
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
const col = (i) => String.fromCharCode(65 + i)
const rowsXml = (rows) => rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => v === null || v === undefined ? '' : typeof v === 'number' ? `<c r="${col(ci)}${ri + 1}"><v>${v}</v></c>` : `<c r="${col(ci)}${ri + 1}" t="inlineStr"><is><t>${esc(v)}</t></is></c>`).join('')}</row>`).join('')
const sheet = (rows, merges = '') => `<?xml version="1.0"?><worksheet><sheetData>${rowsXml(rows)}</sheetData>${merges}</worksheet>`
const program = [
  ['M', 'S', 'G', null, 'ALLENAMENTO ', 'RISULTATO ', 'SENSAZIONI'],
  [],
  ['MAR', 10, 2, 'L', '3km fondo + 6x800 @4\'00" con 90" rec + 2km fondo', '3:12 media', 'Buone'],
  [null, null, 3, 'M', 'Palestra'],
  [null, null, 4, 'M', 'Riposo'],
  [null, null, 5, 'G', '8km scarico'],
  [null, null, 8, 'D', 'Trail Monte Prova (15km)'],
]
const gym = [
  ['GIORNO 1'], ['Modalità', 'Esercizio', 'Set', 'Reps target'], [],
  [null, 'Drop jump', 3, 10], ['Superset', 'Trazioni', 4, '6-8'], [null, 'Push up', 4, 'Max'],
  ['GIORNO 2'], ['Modalità', 'Esercizio', 'Set', 'Reps target'], [null, 'Squat jump', 3, 10],
]
const xlsx = Buffer.from(zipSync({
  'xl/workbook.xml': strToU8('<workbook xmlns:r="x"><sheets><sheet name="PROGRAMMA 2026" sheetId="1" r:id="rId1"/><sheet name="Foglio4" sheetId="2" r:id="rId2"/></sheets></workbook>'),
  'xl/_rels/workbook.xml.rels': strToU8('<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>'),
  'xl/worksheets/sheet1.xml': strToU8(sheet(program)),
  'xl/worksheets/sheet2.xml': strToU8(sheet(gym, '<mergeCells count="1"><mergeCell ref="A5:A6"/></mergeCells>')),
}))
;(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT' })
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem('init')) return; sessionStorage.setItem('init', '1')
    localStorage.setItem('trainer:lang_chosen', '1'); localStorage.setItem('trainer:gate', 'skip'); localStorage.setItem('trainer:walkthrough_done', '1'); localStorage.setItem('trainer:role', 'coach'); localStorage.setItem('trainer:seenVersion', '99.0.0')
    localStorage.setItem('trainer:cfg:pushUrl', 'https://worker.test')
    sessionStorage.setItem('trainer:token', JSON.stringify({ token: 'tok-fake', exp: Date.now() + 3600_000 }))
  })
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
  let aiCalls = 0
  await ctx.route(W + '/**', async (r) => {
    const req = r.request(); const u = new URL(req.url())
    if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors })
    if (u.pathname === '/health') return r.fulfill({ json: { ok: true, auth: true, push: false, bridge: false, ai: true }, headers: cors })
    if (u.pathname === '/ai/import') { aiCalls++; return r.fulfill({ json: { text: '{"sessions":[]}', used: 1, limit: 10, remaining: 9 }, headers: cors }) }
    return r.fulfill({ status: 404, json: {}, headers: cors })
  })
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
  await p.goto('http://localhost:4173/'); await p.waitForSelector('text=Oggi >> visible=true')
  await p.getByRole('navigation').getByRole('button', { name: 'Atleti', exact: true }).click()
  await p.getByRole('button', { name: 'Importa / Esporta' }).click(); await p.getByRole('tab', { name: 'Importa' }).click()
  const fold = p.getByRole('button', { name: /Hai già un piano in un file/ })
  if ((await fold.getAttribute('aria-expanded')) === 'false') await fold.click()
  const file = { name: 'Atleta.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: xlsx }

  const c = p.waitForEvent('filechooser'); await p.getByRole('button', { name: 'Converti un file con l’AI' }).click(); await (await c).setFiles(file)
  const info = p.getByTestId('excel-local-info'); await info.waitFor()
  const txt = await info.innerText()
  ok(/4 allenamenti dal foglio PROGRAMMA 2026/.test(txt) && /Schede di potenziamento: 2/.test(txt), 'letto sul dispositivo: 4 allenamenti (riposo escluso) e 2 schede: ' + txt)
  const json = JSON.parse(await p.locator('textarea').last().inputValue())
  ok(json.sessions[0].date === '2026-03-02' && json.sessions[0].discipline === 'corsa_intervalli' && json.sessions[0].status === 'done', 'date da mese + giorno, ripetute, risultato → completato')
  ok(json.sessions[3].discipline === 'gara' && json.sessions[3].target.distance === '15 km', 'la gara diventa un obiettivo con la distanza')
  ok(json.sheets[0].blocks[1].supersetId === 'A' && json.sheets[0].blocks[2].supersetId === 'A' && json.sheets[0].blocks[1].reps === '6-8', 'schede con superset (celle unite)')
  ok(aiCalls === 0, 'nessuna chiamata all’AI')
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/excel-local.png`, fullPage: true })

  ok(await p.getByRole('button', { name: 'Leggi un Excel senza AI' }).count() === 0, 'nessun tasto separato: si usa quello dell’AI')

  // template Excel da scaricare
  const dl = p.waitForEvent('download'); await p.getByRole('button', { name: 'Scarica il template Excel' }).click()
  const d = await dl; const path = await d.path()
  const { unzipSync, strFromU8 } = require('fflate')
  const wb = strFromU8(unzipSync(require('fs').readFileSync(path))['xl/workbook.xml'])
  ok(/programma-20\d\d\.xlsx/.test(d.suggestedFilename()) && /PROGRAMMA 20\d\d/.test(wb) && /SCHEDE/.test(wb), 'template scaricato: ' + d.suggestedFilename())

  await p.getByRole('button', { name: 'Importa anche le schede nella libreria' }).click(); await p.waitForTimeout(400)
  ok(await p.getByText('Importate 2 schede').count() >= 1, 'le schede entrano nella libreria')
  await p.getByRole('button', { name: 'Importa nel piano' }).click(); await p.waitForTimeout(800)
  ok(errs.length === 0, 'nessun errore JS ' + errs.join(' | '))
  await b.close()
})().catch((e) => { console.error('ERRORE', e); process.exit(1) })
