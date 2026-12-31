// E2E (demo): sulla scheda Piano il pulsante centrale mostra il periodo che si guarda (non più «Oggi»), il selettore Settimana/Mese
// in alto non c'è più e un tocco sul periodo apre la scelta di settimana o mese. Uso: ... node e2e/plan-period.cjs [cartella-screenshot]
const { chromium } = require('playwright')
const BASE = 'http://localhost:4173/'
const SHOTS = process.argv[2]
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
;(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT' })
  await ctx.addInitScript(() => { if (sessionStorage.getItem('init')) return; sessionStorage.setItem('init', '1'); localStorage.setItem('trainer:lang_chosen', '1'); localStorage.setItem('trainer:gate', 'skip'); localStorage.setItem('trainer:walkthrough_done', '1'); localStorage.setItem('trainer:role', 'coach'); localStorage.setItem('trainer:seenVersion', '99.0.0') })
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
  await p.goto(BASE); await p.waitForSelector('text=Oggi >> visible=true'); await p.getByRole('button', { name: 'Piano' }).first().click(); await p.waitForTimeout(700)
  const period = p.locator('[data-tour="plan-view"]')
  const bar = period.locator('xpath=..') // la barra: frecce e periodo
  const weekRe = /\d{1,2} \w{3,4}\.? [–-] \d{1,2} \w{3,4}\.?/
  const label = async () => (await period.innerText()).trim()
  ok(await p.getByRole('tab', { name: 'Settimana' }).count() === 0 && await p.getByRole('tab', { name: 'Mese' }).count() === 0, 'sopra non c’è più il selettore «Settimana / Mese»')
  ok(await bar.getByRole('button', { name: 'Oggi', exact: true }).count() === 0 && !/^Oggi$/.test(await label()), 'il pulsante «Oggi» non c’è più nella barra del periodo')
  ok(weekRe.test(await label()), `il pulsante centrale mostra la settimana: «${await label()}»`)
  const first = await label()
  // frecce: la scritta segue
  await bar.getByRole('button', { name: 'Successiva' }).click(); await p.waitForTimeout(300)
  ok(await label() !== first && weekRe.test(await label()), `freccia avanti: ora «${await label()}»`)
  await bar.getByRole('button', { name: 'Precedente' }).click(); await p.waitForTimeout(300)
  ok(await label() === first, 'freccia indietro: si torna alla settimana di prima')
  // apre la scelta
  await period.click(); const sh = p.getByRole('dialog', { name: 'Scegli il periodo' }); await sh.waitFor()
  ok(await sh.getByRole('tab', { name: 'Settimana' }).getAttribute('aria-selected') === 'true', 'si apre «Scegli il periodo» con «Settimana» selezionata')
  ok(await sh.locator('[aria-current="true"]').count() === 1, 'la settimana che si sta guardando è evidenziata')
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/plan-period-week.png` })
  // sceglie la settimana seguente del mese (riga successiva a quella corrente)
  const rows = sh.getByRole('button', { name: /^Settimana / })
  const n = await rows.count(); const curIdx = await rows.evaluateAll((l) => l.findIndex((x) => x.getAttribute('aria-current') === 'true'))
  const pickIdx = curIdx + 1 < n ? curIdx + 1 : curIdx - 1
  const name = await rows.nth(pickIdx).getAttribute('aria-label')
  await rows.nth(pickIdx).click(); await sh.waitFor({ state: 'detached' })
  ok(await label() !== first && weekRe.test(await label()), `scelta una settimana: ora «${await label()}» (era «${first}»)`)
  ok(name.includes((await label()).split(' ')[0]), 'la settimana scelta è proprio quella toccata')
  // mese
  await period.click(); await sh.waitFor(); await sh.getByRole('tab', { name: 'Mese' }).click()
  const now = new Date(); const monthNames = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre']
  ok(await sh.getByRole('button', { name: monthNames[now.getMonth()], exact: true }).count() === 1 && await sh.getByRole('button').filter({ hasText: /^[a-zì]+$/ }).count() >= 12, 'modalità «Mese»: i 12 mesi dell’anno')
  await sh.getByRole('button', { name: 'Anno successivo' }).click()
  ok(await sh.getByText(String(now.getFullYear() + 1), { exact: true }).count() === 1, 'le frecce dell’anno cambiano anno')
  await sh.getByRole('button', { name: 'Anno precedente' }).click()
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/plan-period-month.png` })
  await sh.getByRole('button', { name: 'marzo', exact: true }).click(); await sh.waitFor({ state: 'detached' })
  ok(/marzo \d{4}/i.test(await label()), `scelto un mese: il pulsante mostra «${await label()}» e la vista è mensile`)
  ok(await p.locator('.grid-cols-7 button').count() >= 28, 'la griglia del mese è visibile')
  // un tocco su un giorno del mese porta alla sua settimana (comportamento di prima)
  await p.locator('.grid-cols-7 button').nth(10).click(); await p.waitForTimeout(400)
  ok(weekRe.test(await label()), 'toccando un giorno del mese si passa alla settimana di quel giorno')
  // Oggi, nella vista scelta
  await period.click(); await sh.waitFor(); await sh.getByRole('button', { name: 'Oggi', exact: true }).click(); await sh.waitFor({ state: 'detached' })
  ok(await label() === first, '«Oggi» (dentro la scelta) riporta alla settimana corrente')
  await period.click(); await sh.waitFor(); await sh.getByRole('tab', { name: 'Mese' }).click(); await sh.getByRole('button', { name: 'Oggi', exact: true }).click()
  ok(new RegExp(monthNames[now.getMonth()] + ' ' + now.getFullYear(), 'i').test(await label()), '«Oggi» in modalità Mese: il mese corrente')
  ok(errs.length === 0, 'nessun errore in console ' + errs.join(' | '))
  await b.close()
})().catch((e) => { console.error('ERRORE', e); process.exit(1) })
