// E2E (build con VITE_COACH_EMAILS=coach@example.com): l'atleta entra solo su invito del coach e vede solo il piano del coach.
// Uso: VITE_COACH_EMAILS=coach@example.com npm run build && npx vite preview --port 4173 &  poi  node e2e/invite-only.cjs
const { chromium } = require('playwright')
const BASE = 'http://localhost:4173/'
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
const FILE = 'planfile1234567'
const db = { schemaVersion: 1, meta: { dbId: 'db1', createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z', updatedBy: 'coach@example.com' },
  athlete: { id: 'a1', name: 'Marco Rossi', focus: 'Tennis agonistico', email: '', coachName: 'Coach', athleteCanEdit: false }, sessions: [] }
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
const newCtx = async (b, { signedIn }) => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT', colorScheme: 'dark' })
  await ctx.addInitScript(([si]) => { if (sessionStorage.getItem('i')) return; sessionStorage.setItem('i', '1')
    for (const [k, v] of Object.entries({ 'trainer:lang_chosen': '1', 'trainer:gate': 'skip', 'trainer:walkthrough_done': '1', 'trainer:role': 'athlete', 'trainer:seenVersion': '99.0.0', 'trainer:cfg:clientId': 'cid.apps.googleusercontent.com' })) localStorage.setItem(k, v)
    if (si) sessionStorage.setItem('trainer:token', JSON.stringify({ token: 'tok', exp: Date.now() + 3600_000 }))
  }, [signedIn])
  await ctx.route('https://www.googleapis.com/**', (r) => {
    const u = new URL(r.request().url()); const json = (o, status = 200) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(o) })
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors })
    if (u.pathname === '/drive/v3/about') return json({ user: { emailAddress: 'atleta@example.com', displayName: 'Atleta' } })
    if (u.pathname === `/drive/v3/files/${FILE}`) return u.searchParams.get('alt') === 'media' ? json(db)
      : json({ id: FILE, name: 'training-plan-marco.json', version: '1', modifiedTime: new Date().toISOString(), ownedByMe: false, capabilities: { canEdit: false } })
    return json({}, 404)
  })
  return ctx
}
;(async () => {
  const b = await chromium.launch()
  // 1) senza account: schermata di accesso, niente demo, anche con il vecchio «salta»
  let ctx = await newCtx(b, { signedIn: false }); let p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
  await p.goto(BASE); await p.waitForSelector('[aria-label="Accesso"]')
  ok(await p.getByRole('button', { name: /Prova senza account/ }).count() === 0, 'atleta senza account: niente «Prova senza account»')
  ok(await p.getByText(/solo su invito del coach/).count() >= 1, 'l’accesso spiega che gli atleti entrano solo su invito')
  await ctx.close()
  // 2) con l'account ma senza invito: schermata d'attesa, nessuna barra
  ctx = await newCtx(b, { signedIn: true }); p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(String(e)))
  await p.goto(BASE); await p.waitForSelector('[data-testid="invite-wall"]'); await p.waitForTimeout(600)
  ok(await p.getByText('atleta@example.com').count() >= 1, 'senza invito: si vede l’account Google da far invitare')
  ok(await p.getByRole('navigation').count() === 0, 'senza invito: nessuna barra di navigazione')
  ok(await p.getByText('Il mio piano').count() === 0, 'senza invito: nessun «Il mio piano»')
  // 3) con il codice: compare il piano del coach
  await p.getByPlaceholder('https://…#join=…').fill(FILE); await p.getByRole('button', { name: 'Collega', exact: true }).last().click()
  await p.waitForSelector('nav'); await p.waitForTimeout(600)
  ok(await p.locator('[data-testid="invite-wall"]').count() === 0, 'collegato: la schermata d’attesa sparisce')
  ok((await p.getByRole('navigation').getByRole('button').allInnerTexts().then((a) => a.map((x) => x.trim()).join('|'))) === 'Oggi|Piano|Potenziamento|Progressi', 'collegato: barra Oggi · Piano · Potenziamento · Progressi')
  await p.getByRole('button', { name: 'Impostazioni', exact: true }).first().click(); await p.waitForTimeout(900)
  const sheet = p.getByRole('dialog').last()
  ok(await sheet.getByRole('tab', { name: 'Coach' }).count() === 0 && await sheet.getByRole('tab', { name: 'Atleta', exact: true }).count() === 0, 'Impostazioni: nessuna scelta del ruolo')
  ok(await sheet.getByText('Marco Rossi').count() >= 1, 'il nome è quello deciso dal coach')
  await sheet.getByRole('button', { name: /Il mio profilo/ }).click(); await p.waitForTimeout(400)
  ok(await sheet.getByText('Tennis agonistico').count() >= 1 && await sheet.getByLabel('Il tuo nome').count() === 0, 'disciplina del coach in sola lettura, niente campo nome')
  ok(await sheet.getByText('Mostra i dati demo').count() === 0, 'niente dati demo')
  ok(errs.length === 0, 'nessun errore in console ' + errs.join(' | '))
  await b.close()
})().catch((e) => { console.error('ERRORE', e); process.exit(1) })
