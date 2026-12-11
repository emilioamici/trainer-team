import { describe, expect, it } from 'vitest'
import { parseFeedback } from './db'
import { autoPhases, clock, matchLevel, parseKm, plannedKm, combineActivities, disciplineFor, filterBySport, splitsOf, paceOf, phaseResults, resultOf, type StravaLap } from './stravaMap'

const laps: StravaLap[] = [
  { i: 1, name: '', distanceM: 2000, movingS: 700 },
  { i: 2, name: '', distanceM: 800, movingS: 190 },
  { i: 3, name: '', distanceM: 800, movingS: 192 },
  { i: 4, name: '', distanceM: 1500, movingS: 540 },
]

describe('Strava: corse e altre attività', () => {
  const a = (id: number, sport: string) => ({ id, name: '', sport, date: '2026-03-02T07:00', distanceM: 0, movingS: 0, elapsedS: 0 })
  it('separa le corse dal resto', () => {
    const all = [a(1, 'Run'), a(2, 'TrailRun'), a(3, 'WeightTraining'), a(4, 'Ride'), a(5, '')]
    expect(filterBySport(all, true).map((x) => x.id)).toEqual([1, 2])
    expect(filterBySport(all, false).map((x) => x.id)).toEqual([3, 4, 5])
  })
  it('allenamento libero: tipo proposto dallo sport', () => {
    expect(disciplineFor('Run')).toBe('fondo_lento')
    expect(disciplineFor('TrailRun')).toBe('fondo_lento')
    expect(disciplineFor('WeightTraining')).toBe('potenziamento')
    expect(disciplineFor('Ride')).toBe('potenziamento')
  })
})

describe('Strava: corrispondenza con l’allenamento', () => {
  const act = (date: string, distanceM: number) => ({ id: 1, name: '', sport: 'Run', date, distanceM, movingS: 1, elapsedS: 1 })
  it('legge le distanze in km e metri', () => {
    expect(parseKm('12 km')).toBe(12); expect(parseKm('1,5 km')).toBe(1.5); expect(parseKm('400 m')).toBe(0.4); expect(parseKm('veloce')).toBeUndefined()
  })
  it('km previsti: obiettivo dei fondi o blocchi × ripetizioni, per fase', () => {
    const b = (phase: 'warmup' | 'main' | 'cooldown', distance: string, reps?: string) => ({ id: phase + distance, phase, title: '', distance, reps })
    const p = plannedKm({ discipline: 'corsa_intervalli', blocks: [b('warmup', '2 km'), b('main', '600 m', '5'), b('cooldown', '1 km')] })
    expect(p.km).toBe(6); expect(p.phases).toEqual({ warmup: 2, main: 3, cooldown: 1 })
    expect(plannedKm({ discipline: 'fondo_lento', target: { distance: '12 km' }, blocks: [] }).km).toBe(12)
  })
  it('verde: stessa data e distanza simile; giallo: distanza simile ma altro giorno; altrimenti niente', () => {
    expect(matchLevel(act('2026-03-02T07:00', 11000), '2026-03-02', 12)).toBe('good')
    expect(matchLevel(act('2026-03-01T07:00', 12100), '2026-03-02', 12)).toBe('near')
    expect(matchLevel(act('2026-03-02T07:00', 5000), '2026-03-02', 12)).toBe('none')
    expect(matchLevel(act('2026-03-02T07:00', 5000), '2026-03-02', undefined)).toBe('good')
  })
})

describe('Strava: split', () => {
  const reps: StravaLap[] = [{ i: 1, name: '', distanceM: 2000, movingS: 700 }, ...[125, 124, 126, 123, 125].map((sec, k) => ({ i: k + 2, name: '', distanceM: 600, movingS: sec })), { i: 7, name: '', distanceM: 1000, movingS: 360 }]
  it('5×600: tempo e passo di ogni ripetuta nel main set, niente split per fasi di un solo giro', () => {
    const r = phaseResults(reps, ['warmup', 'main', 'main', 'main', 'main', 'main', 'cooldown'])
    expect(r.warmup?.splits).toBeUndefined()
    expect(r.main?.splits).toHaveLength(5)
    expect(r.main?.splits?.[0]).toEqual({ distanceM: 600, sec: 125, pace: '3:28 /km' })
  })
  it('un solo giro non produce split; clock formatta m:ss', () => {
    expect(splitsOf(reps.slice(0, 1))).toBeUndefined()
    expect(clock(125)).toBe('2:05')
    expect(clock(3725)).toBe('1:02:05')
  })
  it('gli split sopravvivono al salvataggio (parseFeedback)', () => {
    const fb = parseFeedback({ loggedAt: 'x', splits: [{ distanceM: 1000, sec: 300, pace: '5:00 /km' }, { foo: 1 }], phases: { main: { distanceKm: 3, splits: phaseResults(reps, ['skip', 'main', 'main', 'skip', 'skip', 'skip', 'skip']).main?.splits } } })
    expect(fb?.splits).toEqual([{ distanceM: 1000, sec: 300, pace: '5:00 /km' }])
    expect(fb?.phases?.main?.splits).toHaveLength(2)
  })
})

describe('Strava → allenamento', () => {
  it('passo e riepilogo', () => {
    expect(paceOf(10000, 3000)).toBe('5:00 /km')
    expect(paceOf(800, 190)).toBe('3:58 /km')
    expect(paceOf(0, 100)).toBeUndefined()
    expect(resultOf(8000.4, 2400)).toEqual({ distanceKm: 8, durationMin: 40, avgPace: '5:00 /km' })
    expect(resultOf(0, 0)).toEqual({ distanceKm: undefined, durationMin: undefined, avgPace: undefined })
  })
  it('assegnazione automatica: primo warm up, ultimo cool down, il resto main set', () => {
    expect(autoPhases(laps)).toEqual(['warmup', 'main', 'main', 'cooldown'])
    expect(autoPhases(laps.slice(0, 2))).toEqual(['main', 'main'])
  })
  it('somma i giri per fase e salta quelli esclusi', () => {
    const r = phaseResults(laps, ['warmup', 'main', 'skip', 'cooldown'])
    expect(r.warmup).toEqual({ distanceKm: 2, durationMin: 12, avgPace: '5:50 /km' })
    expect(r.main).toEqual({ distanceKm: 0.8, durationMin: 3, avgPace: '3:58 /km' })
    expect(r.cooldown).toMatchObject({ distanceKm: 1.5, avgPace: '6:00 /km' })
    expect(phaseResults(laps, ['skip', 'skip', 'skip', 'skip'])).toEqual({})
  })
  it('un’attività per fase: risultato di ogni fase e totali', () => {
    const a = (id: number, distanceM: number, movingS: number) => ({ id, name: '', sport: 'Run', date: '2026-03-02T07:00', distanceM, movingS, elapsedS: movingS })
    const r = combineActivities({ warmup: a(1, 2000, 700), main: a(2, 4800, 1140), cooldown: a(3, 1000, 360) })
    expect(r.phases.warmup).toEqual({ distanceKm: 2, durationMin: 12, avgPace: '5:50 /km' })
    expect(r.phases.main).toMatchObject({ distanceKm: 4.8, durationMin: 19 })
    expect(r.total).toEqual({ distanceKm: 7.8, durationMin: 37, avgPace: '4:42 /km' })
    expect(combineActivities({ main: a(2, 4800, 1140) }).phases.warmup).toBeUndefined()
    expect(combineActivities({})).toEqual({ total: { distanceKm: undefined, durationMin: undefined, avgPace: undefined }, phases: {} })
  })
  it('il feedback con le fasi sopravvive a lettura e scrittura del file; il resto viene scartato', () => {
    const fb = parseFeedback({ distanceKm: 10, loggedAt: 'x', phases: { warmup: { distanceKm: 2, avgPace: '5:50 /km', gps: 'segreto' }, main: {}, altro: { distanceKm: 1 } } })
    expect(fb?.phases).toEqual({ warmup: { distanceKm: 2, durationMin: undefined, avgPace: '5:50 /km' } })
    expect(parseFeedback({ loggedAt: 'x' })?.phases).toBeUndefined()
    // il badge «da Strava»: solo se vero, per il totale e per ogni fase
    const b = parseFeedback({ loggedAt: 'x', strava: true, phases: { warmup: { distanceKm: 2, strava: true }, main: { distanceKm: 3, strava: 'sì' } } })
    expect(b?.strava).toBe(true)
    expect(b?.phases?.warmup?.strava).toBe(true)
    expect(b?.phases?.main?.strava).toBeUndefined()
    expect(parseFeedback({ loggedAt: 'x', strava: 'true' })?.strava).toBeUndefined()
  })
})
