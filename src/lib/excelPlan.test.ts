import { describe, expect, it } from 'vitest'
import { guessDiscipline, readExcelPlan } from './excelPlan'
import { parsePlanFile } from './planIO'
import { extractSheets } from './sheetsIO'
import type { SheetLike } from '../services/xlsx'

// stessa struttura degli Excel dei coach: programma (mese · settimana · giorno · lettera · allenamento … risultato · sensazioni), schede GIORNO N, appuntamenti
const program: SheetLike = {
  sheet: 'PROGRAMMA 2026',
  data: [
    ['M', 'S', 'G', null, 'ALLENAMENTO ', null, null, null, null, 'RISULTATO ', 'SENSAZIONI', 'Km SETTIMANA '],
    [null, null, null, null, null, null, null, null, null, null, null, 'Km Q'],
    ['GEN', 1, 1, 'G', null],
    [null, null, 2, 'V', '3km fondo + 10x500 @3\'30" con 1\' rec + 2km fondo', null, null, null, null, 'Ripetute tra 1\'43" e 1\'49"', 'Bene'],
    [null, null, 3, 'S', 'Riposo'],
    [null, null, 4, 'D', 'Hyrox', null, null, null, null, 'Saltato, ho fatto CrossFit'],
    ['FEB', 6, 1, 'D', '6-8km scarico'],
    [null, null, 30, 'L', 'non esiste'],
    ['DIC', 48, 31, 'G', 'Corrigubbio (10km)'],
    ['GEN', 1, 2, 'V', '10km fondo ultimi 2 progressivi'],
  ],
}
const gym: SheetLike = {
  sheet: 'Foglio4',
  data: [
    ['GIORNO 1'],
    ['Modalità', 'Esercizio', 'Set', 'Reps target'],
    [],
    [null, 'Drop jump', 3, 10],
    ['Superset', 'Pull up presa prona', 4, '6-8'],
    [null, 'Push up', 4, 'Max'],
    [null, 'Stacco da terra', 4, '6-8'],
    ['GIORNO 2'],
    ['Modalità', 'Esercizio', 'Set', 'Reps target'],
    [null, 'Squat jump', 3, 10],
  ],
  merges: [{ r0: 4, c0: 0, r1: 5, c1: 0 }],
}
const checks: SheetLike = { sheet: 'Check', data: [['Data', 'Appuntamento'], ['2026-02-01', 'Check mensile']] }

describe('Excel letto sul dispositivo (senza AI)', () => {
  const r = readExcelPlan([program, gym, checks], 2025)!
  it('riconosce i fogli: programma, schede, e segnala gli altri', () => {
    expect(r.program).toEqual(['PROGRAMMA 2026']); expect(r.gym).toEqual(['Foglio4']); expect(r.skipped).toEqual(['Check'])
  })
  it('date da mese + giorno, anno dal nome del foglio e cambio anno dopo dicembre; riposi e date impossibili saltati', () => {
    expect(r.plan.sessions.map((s) => s.date)).toEqual(['2026-01-02', '2026-01-04', '2026-02-01', '2026-12-31', '2027-01-02'])
  })
  it('discipline, blocchi delle ripetute, obiettivi, gare', () => {
    const [rip, hyrox, scarico, gara, prog] = r.plan.sessions
    expect(rip.discipline).toBe('corsa_intervalli')
    expect(rip.blocks.map((b) => b.phase)).toEqual(['warmup', 'main', 'cooldown'])
    expect(rip.blocks[1]).toMatchObject({ sets: '10', pace: '3\'30"', rest: "1'" })
    expect(hyrox.discipline).toBe('potenziamento')
    expect(scarico).toMatchObject({ discipline: 'fondo_lento', target: { distance: '6-8 km' } })
    expect(gara).toMatchObject({ discipline: 'gara', target: { distance: '10 km' } })
    expect(prog.discipline).toBe('fondo_progressivo')
  })
  it('risultato e sensazioni diventano il feedback; «saltato» → saltato', () => {
    expect(r.plan.sessions[0]).toMatchObject({ status: 'done', feedback: { comment: 'Risultato: Ripetute tra 1\'43" e 1\'49"\nSensazioni: Bene' } })
    expect(r.plan.sessions[1].status).toBe('skipped')
    expect(r.plan.sessions[2].status).toBeUndefined()
  })
  it('schede GIORNO N con superset (celle unite)', () => {
    expect(r.plan.sheets.map((s) => s.name)).toEqual(['Giorno 1', 'Giorno 2'])
    const b = r.plan.sheets[0].blocks
    expect(b.map((x) => x.supersetId ?? '')).toEqual(['', 'A', 'A', ''])
    expect(b[1]).toMatchObject({ title: 'Pull up presa prona', sets: '4', reps: '6-8' })
  })
  it('il JSON prodotto si importa come quello dell’AI (sessioni + schede)', () => {
    const text = JSON.stringify(r.plan)
    const p = parsePlanFile(text, '2026-01-05', 'coach')
    expect(p.sessions).toHaveLength(5)
    expect(p.sessions.find((s) => s.discipline === 'gara')?.title).toBe('Corrigubbio (10km)')
    expect(extractSheets(text)).toHaveLength(2)
  })
  it('senza un foglio programma riconoscibile → null (resta l’AI)', () => {
    expect(readExcelPlan([gym, checks], 2026)).toBeNull()
  })
  it('disciplina dal testo', () => {
    expect(guessDiscipline('Bike 45\' con rpm 70-80')).toBe('potenziamento')
    expect(guessDiscipline('10 km fondo @4\'30"/40"')).toBe('fondo_veloce')
    expect(guessDiscipline('3 km fondo + 8x500 @ritmo gara + 3 km fondo')).toBe('corsa_intervalli')
    expect(guessDiscipline('Trail Monte Aguzzo')).toBe('gara')
    expect(guessDiscipline('Valencia 10k Iberçaja (10 km)')).toBe('gara')
    expect(guessDiscipline('Madrìd Médio Maratòn (21 km)')).toBe('gara')
  })
})
