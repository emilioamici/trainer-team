import { describe, expect, it } from 'vitest'
import { blankSession, newAthlete, newDb } from './db'
import { athleteOverview, painTrends } from './overview'
import type { WorkoutSession } from '../types'

const TODAY = '2026-03-04' // mercoledì
const s = (date: string, o: Partial<WorkoutSession> = {}): WorkoutSession => ({ ...blankSession(date, 'coach'), title: 'S ' + date, blocks: [{ id: 'b', phase: 'main', title: 'x', distance: '10 km' }], ...o })
const db = (sessions: WorkoutSession[]) => ({ ...newDb(newAthlete('A'), 'x'), sessions })

describe('panoramica atleta', () => {
  it('oggi, settimana, km e sedute senza risultato', () => {
    const o = athleteOverview(db([
      s('2026-03-02', { status: 'done', feedback: { distanceKm: 10, loggedAt: '' } }),
      s('2026-03-03'), // passata, mai registrata
      s('2026-03-04'),
      s('2026-03-06'),
    ]), TODAY)
    expect(o).toMatchObject({ today: 'planned', weekSessions: 4, weekDone: 1, weekDoneKm: 10, weekPlannedKm: 40, missing: 1 })
  })
  it('segnali: fastidi, RPE alto, troppe sedute mancanti, parole nei commenti', () => {
    const o = athleteOverview(db([
      s('2026-03-01', { status: 'done', feedback: { rpe: 9, loggedAt: '' } }),
      s('2026-03-02', { status: 'done', feedback: { pain: [{ zone: 'Flessore', level: 2 }], loggedAt: '' } }),
      s('2026-03-03', { status: 'done', feedback: { comment: 'un po’ di dolore al polpaccio', loggedAt: '' } }),
      s('2026-02-25'), s('2026-02-26'),
    ]), TODAY)
    const kinds = o.flags.map((f) => f.kind)
    expect(kinds).toEqual(expect.arrayContaining(['pain', 'rpe', 'missing', 'note']))
    expect(o.attention).toBeGreaterThan(8)
  })
  it('niente da segnalare → attenzione 0', () => {
    expect(athleteOverview(db([s('2026-03-02', { status: 'done', feedback: { rpe: 6, loggedAt: '' } })]), TODAY)).toMatchObject({ attention: 0, flags: [] })
  })
})

describe('prossima gara nella panoramica', () => {
  it('compare con i giorni mancanti', () => {
    const o = athleteOverview(db([s('2026-03-20', { title: 'Mezza', race: { distanceKm: 21.0975 } }), s('2026-03-10', { title: 'Dieci', race: { distanceKm: 10 } })]), TODAY)
    expect(o.race).toEqual({ title: 'Dieci', date: '2026-03-10', days: 6, distanceKm: 10 })
    expect(athleteOverview(db([]), TODAY).race).toBeUndefined()
  })
})

describe('andamento dei fastidi', () => {
  it('sale, scende, uguale, nuovo', () => {
    const p = (date: string, zone: string, level: number) => s(date, { status: 'done', feedback: { pain: [{ zone, level }], loggedAt: '' } })
    const t = painTrends([p('2026-03-01', 'Flessore', 2), p('2026-03-03', 'Flessore', 4), p('2026-03-02', 'Ginocchio', 3), p('2026-02-20', 'Ginocchio', 5), p('2026-03-04', 'Schiena', 1)])
    const by = (z: string) => t.find((x) => x.zone === z)!
    expect(by('Flessore')).toMatchObject({ level: 4, prev: 2, trend: 'up' })
    expect(by('Ginocchio')).toMatchObject({ level: 3, prev: 5, trend: 'down' })
    expect(by('Schiena')).toMatchObject({ trend: 'new' })
  })
})
