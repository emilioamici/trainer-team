// E2E (demo): test e misurazioni in Progressi. L'atleta aggiunge (misura predefinita e personalizzata), vede variazione, record e grafico,
// elimina; i valori restano dopo il ricaricamento. Uso: ... node e2e/measurements.cjs [cartella-screenshot]
const { chromium } = require('playwright')
const BASE = 'http://localhost:4173/'
const SHOTS = process.argv[2]
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
;(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT' })
  await ctx.addInitScript(() => { if (sessionStorage.getItem('init')) return; sessionStorage.setItem('init', '1'); localStorage.setItem('trainer:lang_chosen', '1'); localStorage.setItem('trainer:gate', 'skip'); localStorage.setItem('trainer:walkthrough_done', '1'); localStorage.setItem('trainer:role', 'coach'); localStorage.setItem('trainer:seenVersion', '99.0.0') })
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
  await p.goto(BASE); await p.waitForSelector('text=Oggi >> visible=true')
  const open = async () => {
    await p.getByRole('navigation').getByRole('button', { name: 'Progressi', exact: true }).click(); await p.waitForTimeout(700)
    const sec = p.getByRole('heading', { name: 'Test e misurazioni' }); await sec.scrollIntoViewIfNeeded()
    return p.locator('main')
  }
  const add = async (sh, { label, name, unit, value, note }) => {
    await sh.getByRole('button', { name: 'Nuova misurazione' }).click()
    if (label) await sh.getByLabel('Misura').selectOption({ label })
    if (name) { await sh.getByLabel('Nome della misura').fill(name); await sh.getByLabel('Unità').fill(unit) }
    await sh.getByLabel(/Valore/).fill(value); if (note) await sh.getByLabel(/Nota/).fill(note)
    await p.getByRole('button', { name: 'Salva la misurazione' }).last().click(); await p.waitForTimeout(500)
  }
  let sh = await open()
  ok(await p.getByRole('heading', { name: 'Test e misurazioni' }).count() === 1, 'in Progressi c’è «Test e misurazioni»')
  ok(await p.getByText(/Nessuna misurazione: aggiungi il primo test/).count() === 1, 'piano vuoto: invito ad aggiungere il primo test')
  await add(sh, { label: 'Salto verticale (CMJ)', value: '37' })
  await add(sh, { label: 'Salto verticale (CMJ)', value: '39,8' })
  await add(sh, { label: 'Salto verticale (CMJ)', value: '38,5' })
  const cmj = sh.getByRole('region', { name: 'Salto verticale (CMJ)' })
  ok(await cmj.count() === 1 && /38,5/.test(await cmj.innerText()) && /−1,3/.test(await cmj.innerText()), 'CMJ: ultimo valore 38,5 cm e variazione −1,3')
  ok(/Record: 39,8/.test(await cmj.innerText()), 'CMJ: il record è 39,8 (il valore più alto)')
  ok(await cmj.locator('.text-warning').count() === 1, 'CMJ: il calo è colorato come peggioramento')
  ok(await cmj.getByRole('img', { name: /Salto verticale \(CMJ\): 37 cm → 38,5 cm/ }).count() === 1, 'CMJ: il grafico ha una descrizione accessibile (da 37 a 38,5 cm)')
  await add(sh, { label: 'Sprint 10 m', value: '1,88' }); await add(sh, { label: 'Sprint 10 m', value: '1,85' })
  const sprint = sh.getByRole('region', { name: 'Sprint 10 m' })
  ok(/1,85/.test(await sprint.innerText()) && /−0,03/.test(await sprint.innerText()), 'sprint 10 m: 1,85 s con −0,03 (un tempo più basso è un miglioramento)')
  ok(await sprint.locator('.text-success').count() === 1, 'sprint: la variazione è colorata come miglioramento')
  if (SHOTS) await cmj.scrollIntoViewIfNeeded().then(() => p.screenshot({ path: `${SHOTS}/measurements.png` }))
  // elenco dei valori ed eliminazione
  await cmj.getByRole('button', { name: /Mostra i valori \(3\)/ }).click()
  await cmj.getByRole('button', { name: /Elimina:/ }).first().click()
  await p.getByRole('dialog', { name: 'Eliminare la misurazione?' }).getByRole('button', { name: 'Elimina' }).click(); await p.waitForTimeout(500)
  ok(await cmj.evaluate((el) => el.querySelectorAll('ul > li').length) === 2, 'eliminata una misurazione: restano 2 valori')
  // misura personalizzata, e lo stesso nome (maiuscole diverse) si accoda alla serie
  await add(sh, { label: 'Altra misura…', name: 'Salto da fermo', unit: 'cm', value: '31', note: 'prima prova' })
  const custom = sh.getByRole('region', { name: 'Salto da fermo' })
  ok(await custom.count() === 1 && /31/.test(await custom.innerText()), 'misura personalizzata «Salto da fermo»: 31 cm')
  await add(sh, { label: 'Altra misura…', name: 'salto da FERMO', unit: 'cm', value: '33' })
  ok(await custom.count() === 1 && /\+2/.test(await custom.innerText()), 'stesso nome (anche con maiuscole diverse): la serie cresce, variazione +2')
  // un valore non valido non si salva
  await sh.getByRole('button', { name: 'Nuova misurazione' }).click(); await sh.getByLabel(/Valore/).fill('abc')
  ok(await p.getByRole('button', { name: 'Salva la misurazione' }).last().isDisabled(), 'valore non numerico: «Salva» è disattivato')
  await sh.getByRole('button', { name: 'Annulla' }).click()
  // dopo il ricaricamento restano
  await p.reload(); await p.waitForSelector('text=Oggi >> visible=true'); sh = await open()
  ok(await sh.getByRole('region', { name: 'Sprint 10 m' }).count() === 1 && await sh.getByRole('region', { name: 'Salto da fermo' }).count() === 1, 'dopo il ricaricamento le misurazioni ci sono ancora')
  ok(await sh.getByRole('region', { name: 'Salto verticale (CMJ)' }).getByRole('button', { name: /Mostra i valori \(2\)/ }).count() === 1, 'e l’eliminazione è rimasta (2 valori CMJ)')
  ok(errs.length === 0, 'nessun errore in console ' + errs.join(' | '))
  await b.close()
})().catch((e) => { console.error('ERRORE', e); process.exit(1) })
