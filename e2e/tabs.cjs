// E2E: scheda Atleti del coach (niente gruppi) e Progressi dell'atleta — modalità demo, nessun account.
// Uso: npm run build && npx vite preview --port 4173 &  poi  node e2e/tabs.cjs [cartella-screenshot]
const { chromium } = require('playwright')
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
const mk = async (b, role, w = 390, h = 844) => {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, locale: 'it-IT', colorScheme: 'dark' })
  await ctx.addInitScript((role) => { localStorage.setItem('trainer:gate', 'skip'); localStorage.setItem('trainer:tutorial_completed', 'true'); localStorage.setItem('trainer:role', role) }, role)
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
  await p.goto('http://localhost:4173/'); await p.waitForSelector('text=Oggi')
  return { ctx, p, errs }
}
;(async () => {
  const b = await chromium.launch()
  // ---- coach ----
  const C = await mk(b, 'coach'); const p = C.p
  const nav = () => p.getByRole('navigation').getByRole('button')
  ok((await nav().allInnerTexts()).map((x) => x.trim()).join('|') === 'Oggi|Piano|Atleti', 'coach: la barra ha Oggi · Piano · Atleti (niente Gruppi)')
  await p.getByRole('navigation').getByRole('button', { name: 'Atleti', exact: true }).click(); await p.waitForSelector('h1:has-text("Atleti")')
  const aTitles = await p.locator('article h2').allInnerTexts()
  ok(aTitles.length >= 1 && aTitles.every((x) => !/Agonistica U16|Gruppo A/i.test(x)), `scheda Atleti: solo atleti individuali (${aTitles.join(' / ')})`)
  ok(await p.getByRole('tab', { name: /Gruppo/ }).count() === 0, 'nessuna scelta Gruppo nel nuovo atleta')
  await p.getByRole('button', { name: 'Aggiungi', exact: true }).first().click()
  ok(await p.getByRole('dialog', { name: /Nuovo Individual Athlete/ }).count() === 1, 'da Atleti «Aggiungi» propone un nuovo atleta individuale')
  await p.keyboard.press('Escape'); await p.waitForTimeout(500)
  // toccando un atleta (la scheda intera) si apre il suo piano; l'ingranaggio apre invece le impostazioni
  const card = p.locator('article[data-tour="team-card"]').first()
  const aName = (await card.locator('h2').innerText()).split('(')[0].replace('demo', '').trim()
  await card.getByRole('button', { name: 'Impostazioni' }).click(); await p.waitForTimeout(700)
  ok(await p.getByRole('heading', { level: 1, name: 'Piano' }).count() === 0 && await p.getByRole('dialog').count() >= 1, 'atleta: l’ingranaggio apre le impostazioni e non il piano')
  await p.keyboard.press('Escape'); await p.waitForTimeout(500)
  await card.locator('h2').click()
  await p.waitForSelector('h1:has-text("Piano")')
  ok(await p.getByText(aName, { exact: false }).count() >= 1, `atleta: toccando la scheda di ${aName} si apre il suo piano`)
  await p.getByRole('navigation').getByRole('button', { name: 'Atleti', exact: true }).click(); await p.waitForSelector('h1:has-text("Atleti")')
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] + '/tabs-coach.png' })
  // Piano: al posto di «Oggi» c'è l'indicazione del periodo; toccandola si sceglie settimana, mese o anno
  await p.getByRole('navigation').getByRole('button', { name: 'Piano', exact: true }).click(); await p.waitForSelector('[data-testid="plan-range"]')
  const range = p.getByTestId('plan-range')
  const w0 = (await range.innerText()).trim()
  ok(/\d/.test(w0) && await p.locator('main').getByRole('button', { name: 'Oggi', exact: true }).count() === 0 && await p.getByRole('tab', { name: 'Mese', exact: true }).count() === 0, `Piano: l'indicazione della settimana (${w0}) al posto di «Oggi» e dei due pulsanti Settimana/Mese`)
  await p.getByRole('button', { name: 'Successiva', exact: true }).click(); await p.waitForTimeout(300)
  const w1 = (await range.innerText()).trim()
  ok(w1 !== w0, `Piano: con «Successiva» l'indicazione cambia (${w1})`)
  await range.click(); await p.waitForTimeout(300)
  const pk = p.getByTestId('period-picker')
  ok(await pk.count() === 1 && await pk.getByRole('tab').count() === 3, 'Piano: toccando l\'indicazione si apre il selettore con Settimana · Mese · Anno')
  await pk.getByRole('button', { name: 'Oggi', exact: true }).click(); await p.waitForTimeout(300)
  ok((await range.innerText()).trim() === w0, 'Piano: «Oggi» nel selettore riporta alla settimana corrente')
  await range.click(); await pk.getByRole('tab', { name: 'Mese' }).click(); await pk.getByRole('button', { name: /^mar$/i }).click(); await p.waitForTimeout(400)
  ok(/marzo/i.test((await range.innerText())) && await p.locator('.grid-cols-7').count() >= 1, 'Piano: scegliendo un mese si vede il mese')
  await range.click(); await pk.getByRole('tab', { name: 'Anno' }).click(); await pk.getByRole('button', { name: String(new Date().getFullYear()), exact: true }).click(); await p.waitForTimeout(400)
  ok((await range.innerText()).trim() === String(new Date().getFullYear()) && await p.getByTestId('year-view').locator('button').count() === 12, 'Piano: scegliendo un anno si vedono i 12 mesi')
  await p.getByTestId('year-view').getByRole('button', { name: /dicembre/i }).click(); await p.waitForTimeout(400)
  ok(/dicembre/i.test(await range.innerText()), 'Piano: toccando un mese dell\'anno si apre quel mese')
  await range.click(); await pk.getByRole('tab', { name: 'Settimana' }).click()
  ok(await pk.getByRole('button', { name: /–/ }).count() >= 4, 'Piano: la scheda Settimana elenca le settimane del mese')
  await pk.getByRole('button', { name: /–/ }).first().click(); await p.waitForTimeout(400)
  ok(/–/.test(await range.innerText()) && await p.getByTestId('year-view').count() === 0, 'Piano: scegliendo una settimana si torna alla vista settimanale')
  await p.getByRole('navigation').getByRole('button', { name: 'Atleti', exact: true }).click(); await p.waitForSelector('h1:has-text("Atleti")')
  ok(C.errs.length === 0, 'coach: nessun errore in console ' + C.errs.join(' | '))
  // cambiando ruolo la scheda si adegua senza schermate vuote
  await p.getByRole('button', { name: 'Impostazioni', exact: true }).first().click()
  await p.getByRole('tab', { name: 'Atleta' }).click(); await p.keyboard.press('Escape'); await p.waitForTimeout(600)
  ok((await nav().allInnerTexts()).map((x) => x.trim()).join('|') === 'Oggi|Piano|Progressi' && await p.getByRole('heading', { level: 1, name: 'Progressi' }).count() === 1, 'cambiando ruolo in Atleta: barra Oggi · Piano · Progressi e pagina Progressi')
  await C.ctx.close()
  // ---- atleta ----
  const A = await mk(b, 'athlete'); const a = A.p
  ok((await a.getByRole('navigation').getByRole('button').allInnerTexts()).map((x) => x.trim()).join('|') === 'Oggi|Piano|Progressi', 'atleta: la barra resta Oggi · Piano · Progressi')
  // desktop: barra laterale
  const D = await mk(b, 'coach', 1280, 800)
  ok(await D.p.getByRole('navigation').getByRole('button', { name: 'Atleti', exact: true }).isVisible() && await D.p.getByRole('navigation').getByRole('button', { name: 'Gruppi', exact: true }).count() === 0, 'desktop: Atleti nella barra laterale, senza Gruppi')
  await b.close()
})().catch((e) => { console.error('ERRORE', e); process.exit(1) })
