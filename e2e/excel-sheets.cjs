// E2E (coach, demo): importazione con AI di un Excel con più fogli → si sceglie da quali importare.
// Worker e Gemini simulati con page.route; l'xlsx è scritto a mano.
// Uso: npm run build && npx vite preview --port 4173 & poi node e2e/excel-sheets.cjs
const { chromium } = require('playwright')
const { strToU8, zipSync } = require('fflate')
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
const W = 'https://worker.test'
const sheet = (rows) => `<?xml version="1.0"?><worksheet><sheetData>${rows}</sheetData></worksheet>`
const xlsx = Buffer.from(zipSync({
  'xl/workbook.xml': strToU8('<workbook xmlns:r="x"><sheets><sheet name="Programma" sheetId="1" r:id="rId1"/><sheet name="Gym A" sheetId="2" r:id="rId2"/><sheet name="Appunti" sheetId="3" r:id="rId3"/></sheets></workbook>'),
  'xl/_rels/workbook.xml.rels': strToU8('<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Target="worksheets/sheet3.xml"/></Relationships>'),
  'xl/sharedStrings.xml': strToU8('<sst><si><t>Giorno</t></si><si><t>Ripetute 6x800</t></si><si><t>Back squat</t></si><si><t>Ricordati di bere</t></si></sst>'),
  'xl/worksheets/sheet1.xml': strToU8(sheet('<row r="1"><c r="A1" t="s"><v>0</v></c></row><row r="2"><c r="A2" t="s"><v>1</v></c></row>')),
  'xl/worksheets/sheet2.xml': strToU8(sheet('<row r="1"><c r="A1" t="s"><v>2</v></c></row>')),
  'xl/worksheets/sheet3.xml': strToU8(sheet('<row r="1"><c r="A1" t="s"><v>3</v></c></row>')),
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
  const sent = []
  await ctx.route(W + '/**', async (r) => {
    const req = r.request(); const u = new URL(req.url())
    if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors })
    if (u.pathname === '/health') return r.fulfill({ json: { ok: true, auth: true, push: false, bridge: false, ai: true }, headers: cors })
    if (u.pathname === '/ai/import') {
      const body = JSON.parse(req.postData() || '{}'); sent.push(Buffer.from(body.data, 'base64').toString())
      return r.fulfill({ json: { text: JSON.stringify({ format: 'trainer-team-plan', version: 1, sessions: [] }), used: 1, limit: 10, remaining: 9 }, headers: cors })
    }
    return r.fulfill({ status: 404, json: {}, headers: cors })
  })
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
  await p.goto('http://localhost:4173/'); await p.waitForSelector('text=Oggi >> visible=true')
  await p.getByRole('navigation').getByRole('button', { name: 'Atleti', exact: true }).click()
  await p.getByRole('button', { name: 'Importa / Esporta' }).click(); await p.getByRole('tab', { name: 'Importa' }).click()
  const fold = p.getByRole('button', { name: /Hai già un piano in un file/ })
  if ((await fold.getAttribute('aria-expanded')) === 'false') await fold.click()
  const pick = async () => { const c = p.waitForEvent('filechooser'); await p.getByRole('button', { name: 'Converti un file con l’AI' }).click(); await (await c).setFiles({ name: 'piano.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: xlsx }) }

  await pick(); await p.waitForTimeout(800)
  const dlg = p.getByTestId('excel-sheets')
  ok(await dlg.count() === 1 && await dlg.getByRole('checkbox').count() === 3, 'Excel con 3 fogli: compare la scelta dei fogli')
  ok(/Programma/.test(await dlg.innerText()) && /2 righe/.test(await dlg.innerText()) && /Gym A/.test(await dlg.innerText()), 'nomi e numero di righe')
  ok(sent.length === 0, 'prima della scelta non viene inviato nulla')
  await dlg.getByRole('checkbox').nth(1).uncheck(); await dlg.getByRole('checkbox').nth(2).uncheck()
  await dlg.getByRole('button', { name: 'Importa i fogli scelti' }).click()
  await p.waitForSelector('text=Importazioni AI rimaste questo mese: 9 su 10')
  ok(sent.length === 1 && sent[0].includes('Ripetute 6x800') && !sent[0].includes('Back squat') && !sent[0].includes('bere'), 'a Gemini arriva solo il foglio scelto')
  await p.waitForTimeout(400)
  // nessuno scelto: tasto spento
  await pick(); await p.waitForTimeout(800)
  const d2 = p.getByTestId('excel-sheets')
  for (let i = 0; i < 3; i++) await d2.getByRole('checkbox').nth(i).uncheck()
  ok(await d2.getByRole('button', { name: 'Importa i fogli scelti' }).isDisabled(), 'senza fogli scelti il tasto è spento')
  await d2.getByRole('checkbox').nth(1).check()
  await d2.getByRole('button', { name: 'Importa i fogli scelti' }).click(); await p.waitForTimeout(800)
  ok(sent.length === 2 && sent[1].includes('Back squat') && !sent[1].includes('Ripetute'), 'un altro foglio: arriva solo quello')
  ok(errs.length === 0, 'nessun errore JS ' + errs.join(' | '))
  await b.close()
})().catch((e) => { console.error('ERRORE', e); process.exit(1) })
