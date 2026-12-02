import { describe, expect, it } from 'vitest'
import { blankSession } from './db'
import { blockMeters, blockType, compareToPlan, kmTotals, paceSeconds, plannedTotalKm } from './loadStats'
import { parseWorkoutText } from './workoutText'
import type { WorkoutSession } from '../types'

const sess = (text: string, over: Partial<WorkoutSession> = {}): WorkoutSession => {
  const w = parseWorkoutText(text)
  return { ...blankSession('2026-03-02', 'coach'), title: w.title, discipline: w.discipline, blocks: w.blocks.map((b, i) => ({ ...b, id: `b${i}` })), ...over }
}

describe('km previsti per tipo', () => {
  it('ripetute = Q, fondo e scarico = F, medio = M', () => {
    const s = sess("4 km fondo + 6x1000 @3'45'' rec 2' + 2 km scarico")
    expect(s.blocks.map(blockType)).toEqual(['F', 'Q', 'F'])
    expect(s.blocks.map((b) => blockMeters(b))).toEqual([4000, 6000, 2000])
    expect(plannedTotalKm([s])).toBe(12)
    expect(blockType({ id: 'x', phase: 'main', title: 'Soglia' })).toBe('M')
  })
  it('rep composte: somma dalle note', () => {
    const s = sess("3km fondo + 8x(300 @3'55'' + 200 @5'15'') + 2km fondo")
    expect(blockMeters(s.blocks[1])).toBe(4000)
  })
})

describe('km fatti', () => {
  it('ripartiti come il piano, con D+ e senza saltate', () => {
    const a = sess("4 km fondo + 6x1000 @3'45'' + 2 km scarico", { status: 'done', feedback: { distanceKm: 13.2, elevGain: 80, loggedAt: '' } }) // piano 12 km
    const b = sess('10 km fondo', { status: 'done', feedback: { distanceKm: 10, loggedAt: '' } })
    const c = sess('10 km fondo', { status: 'skipped', feedback: { distanceKm: 99, loggedAt: '' } })
    const t = kmTotals([a, b, c])
    expect(t.tot).toBe(23.2)
    expect(t.Q).toBe(6.6) // 13,2 × 6/12
    expect(t.F).toBe(16.6) // 13,2 × 6/12 + 10
    expect(t.D).toBe(80)
  })
})

describe('ritmi', () => {
  it('paceSeconds', () => {
    expect(paceSeconds("3'45''")).toBe(225)
    expect(paceSeconds("4'20''/25''")).toBe(262.5)
    expect(paceSeconds("3'40/45''")).toBe(222.5)
    expect(paceSeconds('3\'45" /km')).toBe(225)
    expect(paceSeconds('veloce')).toBeUndefined()
  })
})

describe('confronto previsto/fatto', () => {
  it('abbina i parziali alle ripetute', () => {
    const laps = [{ d: 4000, t: 1200 }, ...[222, 225, 228, 231, 226, 219].map((t) => ({ d: 1000, t })), { d: 2000, t: 660 }]
    const s = sess("4 km fondo + 6x1000 @3'45'' + 2 km scarico", { status: 'done', feedback: { distanceKm: 12, laps, loggedAt: '' } })
    const c = compareToPlan(s)!
    expect(c.plannedKm).toBe(12)
    expect(c.actualKm).toBe(12)
    expect(c.rows).toHaveLength(6)
    expect(c.rows[0]).toMatchObject({ target: 225, actual: 222, delta: -3 })
    expect(c.rows[3].delta).toBe(6)
  })
  it('senza parziali compatibili: solo i km; senza dati: null', () => {
    const s = sess("4 km fondo + 6x1000 @3'45''", { status: 'done', feedback: { distanceKm: 9, laps: [{ d: 3000, t: 900 }], loggedAt: '' } })
    expect(compareToPlan(s)!.rows).toEqual([])
    expect(compareToPlan(sess('Hyrox'))).toBeNull()
  })
})
