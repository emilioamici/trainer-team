import { describe, expect, it } from 'vitest'
import { readXlsxDisplayed } from '../services/xlsxRaw'
import { readExcelPlan } from './excelPlan'
import { buildExcelTemplate, GYM_DAYS } from './excelTemplate'

describe('template Excel', () => {
  it('ha il foglio programma con un giorno per riga e le schede GIORNO N', () => {
    const [prog, gym] = readXlsxDisplayed(buildExcelTemplate(2027))
    expect(prog!.sheet).toBe('PROGRAMMA 2027')
    expect([0, 1, 2, 4, 5, 6].map((i) => prog!.data[0]![i])).toEqual(['M', 'S', 'G', 'ALLENAMENTO', 'RISULTATO', 'SENSAZIONI'])
    expect(prog!.data.length).toBe(366) // intestazione + 365 giorni
    expect(prog!.data[1]!.slice(0, 4)).toEqual(['GEN', 1, 1, 'V']) // 1/1/2027 è venerdì
    expect(prog!.data[4]!.slice(1, 4)).toEqual([2, 4, 'L']) // lunedì 4: settimana 2
    expect(gym!.sheet).toBe('SCHEDE')
    expect(gym!.data.filter((r) => /^GIORNO \d$/.test(String(r?.[0] ?? ''))).length).toBe(GYM_DAYS)
  })

  it('compilato, si rilegge senza AI', () => {
    const sheets = readXlsxDisplayed(buildExcelTemplate(2027))
    const [prog, gym] = sheets
    prog!.data[1]![4] = '10km fondo lento'; prog!.data[1]![5] = '10,2 km'; prog!.data[1]![6] = 'Bene'
    prog!.data[3]![4] = '3km fondo + 6x400 @4:00 rec 1\' + 2km defaticamento'
    prog!.data[40]![4] = 'Riposo'
    gym!.data[2] = ['Superset', 'Squat', 4, '8', '60kg', '90"', '']
    gym!.data[3] = [null, 'Push up', 4, 'Max', null, null, null]
    gym!.merges = [...(gym!.merges ?? []), { r0: 2, c0: 0, r1: 3, c1: 0 }]
    const r = readExcelPlan(sheets, 2000, 'template.xlsx')!
    expect(r.plan.sessions.map((s) => [s.date, s.discipline])).toEqual([['2027-01-01', 'fondo_lento'], ['2027-01-03', 'corsa_intervalli']])
    expect(r.plan.sessions[0]!.status).toBe('done')
    expect(r.plan.sheets.map((s) => s.name)).toEqual(['Giorno 1'])
    expect(r.skipped).toEqual([])
  })

  it('in inglese', () => {
    const [prog, gym] = readXlsxDisplayed(buildExcelTemplate(2027, 'en'))
    expect(prog!.sheet).toBe('PROGRAM 2027')
    expect(prog!.data[1]!.slice(0, 4)).toEqual(['JAN', 1, 1, 'F'])
    expect(gym!.data[0]![0]).toBe('DAY 1')
  })
})
