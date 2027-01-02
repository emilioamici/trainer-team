import { describe, expect, it } from 'vitest'
import { applyExtras, emptyExtras, extraKey, mergeExtras, parseExtras, sameExtras, stampExtras } from './sheetExtras'
import { mergeSheetSessions, parseProgramSheet } from './sheetDb'
import type { WorkoutSession } from '../types'

const rows = [['Amici Emilio'], ['Data', 'Allenamento previsto', 'Allenamento svolto', 'Passi al km', 'Sensazioni generali', 'Note per il coach', 'Q previsti km'],
  [46389, 'Potenziamento palestra'], [46390, '10 km fondo lento']]
const read = () => parseProgramSheet('Programma 2027', rows).sessions

describe('schede delle sedute del foglio', () => {
  it('le schede impostate con «Modifica» restano dopo la rilettura del foglio', () => {
    const local = read().map((s, i) => (i === 0 ? { ...s, sheetSlots: [1, 2, 4] } : s)) as WorkoutSession[]
    expect(mergeSheetSessions(local, read(), new Set()).sessions[0].sheetSlots).toEqual([1, 2, 4])
  })
  it('si segnano quando cambiano e si rimettono nelle sedute lette', () => {
    const before = read()
    const after = before.map((s, i) => (i === 0 ? { ...s, sheetSlots: [1, 2], chosenSlots: [4] } : s)) as WorkoutSession[]
    const ex = stampExtras(before, after, emptyExtras('abc'), '2027-01-02T10:00:00Z')
    expect(ex.items[extraKey(before[0])]).toEqual({ sheetSlots: [1, 2], chosenSlots: [4], updatedAt: '2027-01-02T10:00:00Z' })
    expect(Object.keys(ex.items)).toHaveLength(1)
    expect(stampExtras(after, after, ex, 'x')).toBe(ex) // nessun cambio: stesso oggetto
    const back = applyExtras(read(), ex)
    expect(back[0]).toMatchObject({ sheetSlots: [1, 2], chosenSlots: [4] })
    expect(back[1].sheetSlots).toBeUndefined()
    // tolte tutte: la voce resta (più recente) e svuota anche le altre copie
    const cleared = stampExtras(after, before, ex, '2027-01-02T11:00:00Z')
    expect(applyExtras(after, cleared)[0].sheetSlots).toBeUndefined()
  })
  it('dispositivo e Drive: vince la modifica più recente; JSON validato', () => {
    const a = { ...emptyExtras('abc'), items: { k: { sheetSlots: [1], updatedAt: '2027-01-02T10:00:00Z' } } } as ReturnType<typeof emptyExtras>
    const b = { ...emptyExtras('abc'), items: { k: { sheetSlots: [2, 3], updatedAt: '2027-01-02T11:00:00Z' }, j: { chosenSlots: [5], updatedAt: '2027-01-01T00:00:00Z' } } } as ReturnType<typeof emptyExtras>
    const m = mergeExtras(a, b)
    expect(m.items.k.sheetSlots).toEqual([2, 3]); expect(m.items.j.chosenSlots).toEqual([5])
    expect(sameExtras(mergeExtras(b, a), m)).toBe(true)
    expect(parseExtras(JSON.parse(JSON.stringify(m)), 'abc')).toEqual(m)
    expect(parseExtras(m, 'altro').items).toEqual({}) // foglio diverso: niente
    expect(parseExtras({ spreadsheetId: 'abc', items: { k: { sheetSlots: [9, 2], updatedAt: 'x' } } }, 'abc').items.k).toEqual({ sheetSlots: [2], updatedAt: 'x' })
  })
})
