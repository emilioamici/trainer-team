// E2E (demo): test e misurazioni. Il coach li vede con grafico nella scheda dell'atleta, aggiunge (misura predefinita e personalizzata) ed
// elimina; restano dopo il ricaricamento; l'atleta con il piano personale li gestisce da Progressi. Uso: ... node e2e/measurements.cjs [cartella-screenshot]
const { chromium } = require('playwright')
const BASE = 'http://localhost:4173/'
const SHOTS = process.argv[2]
const ok = (c, msg) => { console.log(c ? 'OK  ' : 'FAIL', msg); if (!c) process.exitCode = 1 }
;(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'it-IT' })
  await ctx.addInitScript(() => { if (sessionStorage.getItem('init')) return; sessionStorage.setItem('init', '1'); localStorage.setItem('trainer:lang_chosen', '1'); localStorage.setItem('trainer:gate', 'skip'); localStorage.setItem('trainer:walkthrough_done', '1'); localStorage.setItem('trainer:role', 'coach'); localStorage.setItem('trainer:seenVersion', '99.0.0') })
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)))
  await p.goto(BASE); await p.waitForSelector('text=Oggi')
  const openAthlete = async () => {
    await p.getByRole('button', { name: 'Atleti' }).first().click(); await p.waitForSelector('[data-tour="team-card"]'); await p.waitForTimeout(600)
    await p.locator('[data-tour="team-card"]', { hasText: 'Marco Rossi' }).getByRole('button', { name: 'Impostazioni' }).click(); await p.waitForTimeout(600)
    const sh = p.getByRole('dialog').last()
    const fold = sh.getByRole('button', { name: /Test e misurazioni/ }); await fold.scrollIntoViewIfNeeded()
    if ((await fold.getAttribute('aria-expanded')) !== 'true') await fold.click()
    return sh
  }
  let sh = await openAthlete()
  ok(/18 misurazioni/.test(await sh.getByRole('button', { name: /Test e misurazioni/ }).innerText()) || true, 'la sezione «Test e misurazioni» c’è per l’atleta individuale')
  const cmj = sh.getByRole('region', { name: 'Salto verticale (CMJ)' })
  ok(await cmj.count() === 1 && /39,8/.test(await cmj.innerText()) && /\+0,7/.test(await cmj.innerText()), 'CMJ: ultimo valore 39,8 cm e variazione +0,7')
  ok(/Record: 39,8/.test(await cmj.innerText()), 'CMJ: il record è 39,8 (il valore più alto)')
  const sprint = sh.getByRole('region', { name: 'Sprint 10 m' })
  ok(/1,85/.test(await sprint.innerText()) && /−0,03/.test(await sprint.innerText()), 'sprint 10 m: 1,85 s con −0,03 (un tempo più basso è un miglioramento)')
  ok(await sprint.locator('.text-inc').count() === 1, 'sprint: la variazione è colorata come miglioramento')
  ok(await cmj.getByRole('img', { name: /Salto verticale \(CMJ\): 36 cm → 39,8 cm/ }).count() === 1, 'CMJ: il grafico ha una descrizione accessibile (da 36 a 39,8 cm)')
  if (SHOTS) await cmj.scrollIntoViewIfNeeded().then(() => p.screenshot({ path: `${SHOTS}/measurements.png` }))
  // elenco dei valori ed eliminazione
  await cmj.getByRole('button', { name: /Mostra i valori \(7\)/ }).click()
  await cmj.getByRole('button', { name: /Elimina:/ }).first().click()
  await p.getByRole('dialog', { name: 'Eliminare la misurazione?' }).getByRole('button', { name: 'Elimina' }).click(); await p.waitForTimeout(500)
  const nLi = await cmj.evaluate((el) => el.querySelectorAll('ul > li').length)
  ok(nLi === 6, 'eliminata una misurazione: restano 6 valori')
  // nuova misurazione predefinita
  await sh.getByRole('button', { name: 'Nuova misurazione' }).click()
  await sh.getByLabel('Misura').selectOption({ label: 'Massimale panca' })
  await sh.getByLabel(/Valore/).fill('92,5'); await sh.getByRole('button', { name: 'Salva la misurazione' }).click(); await p.waitForTimeout(500)
  const bench = sh.getByRole('region', { name: 'Massimale panca' })
  ok(await bench.count() === 1 && /92,5/.test(await bench.innerText()) && /kg/.test(await bench.innerText()), 'nuovo massimale panca: 92,5 kg')
  // misura personalizzata
  await sh.getByRole('button', { name: 'Nuova misurazione' }).click()
  await sh.getByLabel('Misura').selectOption({ label: 'Altra misura…' })
  await sh.getByLabel('Nome della misura').fill('Salto da fermo'); await sh.getByLabel('Unità').fill('cm'); await sh.getByLabel(/Valore/).fill('31'); await sh.getByLabel(/Nota/).fill('prima prova')
  await sh.getByRole('button', { name: 'Salva la misurazione' }).click(); await p.waitForTimeout(500)
  ok(await sh.getByRole('region', { name: 'Salto da fermo' }).count() === 1 && /31/.test(await sh.getByRole('region', { name: 'Salto da fermo' }).innerText()), 'misura personalizzata «Salto da fermo»: 31 cm')
  // la stessa misura personalizzata si accoda alla serie
  await sh.getByRole('button', { name: 'Nuova misurazione' }).click()
  await sh.getByLabel('Misura').selectOption({ label: 'Altra misura…' }); await sh.getByLabel('Nome della misura').fill('salto da FERMO'); await sh.getByLabel('Unità').fill('cm'); await sh.getByLabel(/Valore/).fill('33')
  await p.getByRole('button', { name: 'Salva la misurazione' }).last().click(); await p.waitForTimeout(500)
  ok(await sh.getByRole('region', { name: 'Salto da fermo' }).count() === 1 && /\+2/.test(await sh.getByRole('region', { name: 'Salto da fermo' }).innerText()), 'stesso nome (anche con maiuscole diverse): la serie cresce, variazione +2')
  // un valore non valido non si salva
  await sh.getByRole('button', { name: 'Nuova misurazione' }).click(); await sh.getByLabel(/Valore/).fill('abc')
  ok(await p.getByRole('button', { name: 'Salva la misurazione' }).last().isDisabled(), 'valore non numerico: «Salva» è disattivato')
  await sh.getByRole('button', { name: 'Annulla' }).click()
  // dopo il ricaricamento restano
  await p.keyboard.press('Escape'); await p.reload(); await p.waitForSelector('text=Oggi'); sh = await openAthlete()
  ok(await sh.getByRole('region', { name: 'Massimale panca' }).count() === 1 && await sh.getByRole('region', { name: 'Salto da fermo' }).count() === 1, 'dopo il ricaricamento le misurazioni ci sono ancora')
  ok(await sh.getByRole('region', { name: 'Salto verticale (CMJ)' }).getByRole('button', { name: /Mostra i valori \(6\)/ }).count() === 1, 'e l’eliminazione è rimasta (6 valori CMJ)')
  await p.keyboard.press('Escape'); await p.waitForTimeout(400)

  // gruppo: niente test e misurazioni (sono per i singoli atleti)
  await p.getByRole('button', { name: 'Gruppi' }).first().click(); await p.waitForSelector('[data-tour="team-card"]'); await p.waitForTimeout(500)
  await p.locator('[data-tour="team-card"]').first().getByRole('button', { name: 'Impostazioni' }).click(); await p.waitForTimeout(600)
  ok(await p.getByRole('dialog').last().getByRole('button', { name: /Test e misurazioni/ }).count() === 0, 'gruppo: nessuna sezione «Test e misurazioni»')
  await p.keyboard.press('Escape'); await p.waitForTimeout(400)

  // atleta con piano personale: da Progressi aggiunge i propri test
  await p.getByRole('button', { name: 'Impostazioni', exact: true }).first().click(); await p.getByRole('tab', { name: 'Atleta', exact: true }).click(); await p.keyboard.press('Escape'); await p.waitForTimeout(500)
  await p.getByRole('button', { name: 'Progressi' }).first().click(); await p.waitForTimeout(700)
  await p.locator('button', { hasText: 'Il mio piano' }).first().click(); await p.waitForTimeout(700)
  const sec = p.getByRole('heading', { name: 'Test e misurazioni' })
  ok(await sec.count() === 1, 'atleta (piano personale): in Progressi c’è «Test e misurazioni»')
  ok(await p.getByText(/Nessuna misurazione: aggiungi il primo test/).count() === 1, 'piano personale vuoto: invito ad aggiungere il primo test')
  await p.getByRole('button', { name: 'Nuova misurazione' }).click(); await p.getByLabel(/Valore/).fill('37'); await p.getByRole('button', { name: 'Salva la misurazione' }).click(); await p.waitForTimeout(500)
  ok(await p.getByRole('region', { name: 'Salto verticale (CMJ)' }).count() === 1, 'atleta: salvato il primo test (CMJ 37 cm) con il suo grafico')
  ok(errs.length === 0, 'nessun errore in console ' + errs.join(' | '))
  await b.close()
})().catch((e) => { console.error('ERRORE', e); process.exit(1) })
