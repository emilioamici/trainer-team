import { describe, expect, it } from 'vitest'
import { blankSession, parseDb, newAthlete, newDb, upsertSession } from './db'
import { daysUntil, distanceKey, fmtDuration, goalDelta, goalPace, nextRace, parseDuration, personalBests, raceResults } from './races'
import type { WorkoutSession } from '../types'

const race = (date: string, km: number, o: Partial<WorkoutSession> = {}): WorkoutSession => ({ ...blankSession(date, 'coach'), title: 'Gara ' + date, race: { distanceKm: km }, ...o })
const done = (date: string, km: number, timeSec: number, goalSec?: number) => race(date, km, { status: 'done', race: { distanceKm: km, goalSec }, feedback: { timeSec, loggedAt: '' } })

describe('durate', () => {
  it('parse e formato', () => {
    expect(parseDuration('39:38')).toBe(2378)
    expect(parseDuration('1:28:15')).toBe(5295)
    expect(parseDuration("1h28'15''")).toBe(5295)
    expect(parseDuration("39'38''")).toBe(2378)
    expect(parseDuration('')).toBeNull()
    expect(parseDuration('veloce')).toBeNull()
    expect(fmtDuration(2378)).toBe('39:38')
    expect(fmtDuration(5295)).toBe('1:28:15')
  })
})

describe('distanze e primati', () => {
  it('distanze standard con tolleranza', () => {
    expect(distanceKey(10.1)).toMatchObject({ label: '10 km', std: true })
    expect(distanceKey(21)).toMatchObject({ label: 'Mezza maratona' })
    expect(distanceKey(8)).toMatchObject({ label: '8 km', std: false })
  })
  it('il primato è il tempo migliore per distanza', () => {
    const list = raceResults([done('2026-01-10', 10, 2423), done('2026-03-01', 10, 2378), done('2026-02-01', 21.0975, 5175), race('2026-04-01', 10)])
    expect(list).toHaveLength(3) // la gara non ancora corsa non conta
    const pb = personalBests(list)
    expect(pb.map((r) => [r.label, r.timeSec])).toEqual([['10 km', 2378], ['Mezza maratona', 5175]])
    expect(list[0].session.date).toBe('2026-03-01') // dalla più recente
    expect(Math.round(list[0].paceSec)).toBe(238)
  })
  it('obiettivo: scarto in secondi', () => {
    const r = raceResults([done('2026-03-01', 10, 2378, 2400)])[0]
    expect(goalDelta(r)).toBe(-22)
    expect(goalDelta(raceResults([done('2026-03-02', 10, 2400)])[0])).toBeNull()
    expect(goalPace(race('2026-05-01', 10, { race: { distanceKm: 10, goalSec: 2400 } }))).toBe('4:00 /km')
  })
})

describe('prossima gara', () => {
  it('la più vicina non ancora corsa; giorni mancanti', () => {
    const l = [race('2026-05-01', 21), race('2026-04-10', 10), done('2026-03-01', 10, 2400)]
    expect(nextRace(l, '2026-03-05')!.date).toBe('2026-04-10')
    expect(nextRace(l, '2026-05-02')).toBeNull()
    expect(daysUntil('2026-04-10', '2026-03-31')).toBe(10)
  })
})

describe('salvataggio', () => {
  it('la gara e il tempo ufficiale sopravvivono a salvataggio e rilettura; valori strani scartati', () => {
    let d = newDb(newAthlete('A'), 'x')
    d = upsertSession(d, done('2026-03-01', 10, 2378, 2400), 'x')
    const again = parseDb(JSON.parse(JSON.stringify(d)))!.sessions[0]
    expect(again.race).toEqual({ distanceKm: 10, goalSec: 2400 })
    expect(again.feedback!.timeSec).toBe(2378)
    const bad = parseDb(JSON.parse(JSON.stringify({ ...d, sessions: [{ ...d.sessions[0], race: { distanceKm: -3 } }] })))!.sessions[0]
    expect(bad.race).toBeUndefined()
  })
})
