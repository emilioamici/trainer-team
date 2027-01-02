import { describe, expect, it } from 'vitest'
import { cellValue, colLetter, firstGymDate, loadCells, parseKgList, rememberLoads, suggestKg, wantsWeight, weekIndex } from './gymLoads'
import type { WorkoutBlock, WorkoutSession } from '../types'

const squat: WorkoutBlock = { id: 'gym-3-1', phase: 'main', title: 'Squat', sets: '4', reps: '8', sheetRow: 25, weekCol: 9, weeks: 10, loads: ['', '', '', '', '', '', '', '', '', ''] }
const sess = (date: string, discipline: WorkoutSession['discipline'] = 'potenziamento') => ({ id: `sheet-${date}`, date, discipline, sheetRow: 5 }) as WorkoutSession

describe('pesi della palestra', () => {
  it('legge i pesi scritti nel foglio', () => {
    expect(parseKgList('40')).toEqual([40])
    expect(parseKgList('42,5 kg')).toEqual([42.5])
    expect(parseKgList('40 / 45 / 50')).toEqual([40, 45, 50])
    expect(parseKgList(60)).toEqual([60])
    expect(parseKgList('')).toEqual([])
  })

  it('una sola cifra se tutte le serie hanno lo stesso peso, altrimenti la lista', () => {
    expect(cellValue([40, 40, 40])).toBe(40)
    expect(cellValue([40, 42.5, null, 45])).toBe('40 / 42,5 / 45')
    expect(cellValue([null, null])).toBeNull()
  })

  it('la settimana si conta a calendario dal lunedì della prima palestra', () => {
    const first = firstGymDate([sess('2027-01-03', 'fondo_lento'), sess('2027-01-07'), sess('2027-01-04')])
    expect(first).toBe('2027-01-04')
    expect(weekIndex('2027-01-08', first!)).toBe(0)
    expect(weekIndex('2027-01-11', first!)).toBe(1)
    expect(weekIndex('2027-01-24', first!)).toBe(2)
  })

  it('scrive nella colonna della settimana e nella riga dell’esercizio', () => {
    expect(colLetter(9)).toBe('J')
    expect(colLetter(18)).toBe('S')
    const r = loadCells('Palestra base 2027', [{ block: squat, kg: [60, 60, 60, 60] }], '2027-01-13', '2027-01-04')
    expect(r).toEqual({ cells: [{ sheet: 'Palestra base 2027', row: 25, col: 10, value: 60 }], outOfRange: false })
    // dopo la 10ª settimana il foglio non ha più colonne
    expect(loadCells('P', [{ block: squat, kg: [60] }], '2027-03-20', '2027-01-04')).toEqual({ cells: [], outOfRange: true })
  })

  it('propone l’ultimo peso: serie precedente, poi dispositivo o foglio (il più recente), poi il carico del coach', () => {
    expect(suggestKg(squat, 2, {}, { current: [50, null, null, null] })).toBe(50)
    const mem = rememberLoads({}, [{ block: squat, kg: [55, 57.5, 60, 60] }], '2027-01-04')
    expect(suggestKg(squat, 2, mem)).toBe(57.5)
    const onSheet = { ...squat, loads: ['55', '62,5', '', '', '', '', '', '', '', ''] }
    expect(suggestKg(onSheet, 1, mem, { first: '2027-01-04' })).toBe(62.5)
    expect(suggestKg({ ...squat, load: '40 kg' }, 1, {})).toBe(40)
    expect(suggestKg(squat, 1, {})).toBeUndefined()
  })

  it('chiede il peso solo per gli esercizi a ripetizioni', () => {
    expect(wantsWeight(squat)).toBe(true)
    expect(wantsWeight({ ...squat, reps: "60''" })).toBe(false)
    expect(wantsWeight({ ...squat, duration: "45''" })).toBe(false)
  })
})
