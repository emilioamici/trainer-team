import { beforeAll, describe, expect, it } from 'vitest'
import { setLangPref } from '../i18n'
import { mergeDb, newAthlete, newDb, newMeasurement, parseDb, parseMeasurement, removeMeasurement, upsertMeasurement } from './db'
import { chartGeometry, fmtNumber, fmtSigned, groupSeries, MAX_MEASUREMENTS, seriesKey } from './measurements'
import type { Measurement } from '../types'

beforeAll(() => setLangPref('it'))
const m = (date: string, metric: string, value: number, extra: Partial<Measurement> = {}): Measurement => ({ id: `${metric}-${date}-${value}`, date, metric, value, updatedAt: `${date}T10:00:00.000Z`, ...extra })
const wait = () => new Promise((r) => setTimeout(r, 5))

describe('serie di misurazioni', () => {
  it('ultimo valore, variazione e miglioramento: più alto è meglio per il salto, più basso per i tempi, nessun giudizio per il peso', () => {
    const s = groupSeries([m('2026-01-01', 'cmj', 36), m('2026-02-01', 'cmj', 38), m('2026-01-01', 'sprint10', 1.95), m('2026-02-01', 'sprint10', 1.9), m('2026-01-01', 'bodyweight', 79), m('2026-02-01', 'bodyweight', 78)])
    const by = (k: string) => s.find((x) => x.key === k)!
    expect(by('cmj').latest.value).toBe(38); expect(by('cmj').delta).toBe(2); expect(by('cmj').improved).toBe(true)
    expect(by('sprint10').delta).toBeCloseTo(-0.05, 5); expect(by('sprint10').improved).toBe(true) // un tempo più basso è un miglioramento
    expect(by('bodyweight').improved).toBeNull()
  })
  it('un peggioramento si riconosce, parità e punto singolo non hanno giudizio', () => {
    const s = groupSeries([m('2026-01-01', 'squat', 120), m('2026-02-01', 'squat', 115), m('2026-02-01', 'bench', 80), m('2026-01-01', 'pullups', 10), m('2026-02-01', 'pullups', 10)])
    const by = (k: string) => s.find((x) => x.key === k)!
    expect(by('squat').improved).toBe(false); expect(by('bench').delta).toBeNull(); expect(by('bench').improved).toBeNull(); expect(by('pullups').improved).toBeNull()
  })
  it('il record è il valore migliore (il più basso per i tempi), anche se non è l’ultimo', () => {
    const s = groupSeries([m('2026-01-01', 'sprint10', 1.9), m('2026-02-01', 'sprint10', 1.85), m('2026-03-01', 'sprint10', 1.88), m('2026-01-01', 'cmj', 40), m('2026-02-01', 'cmj', 38)])
    expect(s.find((x) => x.key === 'sprint10')!.best.value).toBe(1.85); expect(s.find((x) => x.key === 'cmj')!.best.value).toBe(40)
  })
  it('le misure personalizzate si raggruppano per nome (senza distinguere maiuscole) e senza nome vengono ignorate', () => {
    const c = (date: string, label: string, value: number) => m(date, 'custom', value, { label, unit: 'cm' })
    const s = groupSeries([c('2026-01-01', 'Salto da fermo', 30), c('2026-02-01', ' salto da FERMO ', 33), m('2026-02-01', 'custom', 5, { label: '  ' })])
    expect(s.length).toBe(1); expect(s[0].points.length).toBe(2); expect(s[0].unit).toBe('cm'); expect(seriesKey(c('2026-01-01', 'A b', 1))).toBe('custom:a b')
  })
  it('le serie più aggiornate vengono per prime', () => {
    const s = groupSeries([m('2026-01-01', 'cmj', 36), m('2026-03-01', 'squat', 100), m('2026-02-01', 'bench', 80)])
    expect(s.map((x) => x.key)).toEqual(['squat', 'bench', 'cmj'])
  })
  it('formattazione dei numeri nella lingua dell’app', () => {
    expect(fmtNumber(38.5, 1)).toBe('38,5'); expect(fmtNumber(120, 1)).toBe('120'); expect(fmtSigned(1.5, 1)).toBe('+1,5'); expect(fmtSigned(-0.05, 2)).toBe('−0,05'); expect(fmtSigned(0, 1)).toBe('0')
  })
})

describe('geometria del grafico', () => {
  const pad = { l: 8, r: 8, t: 10, b: 22 }
  it('un solo punto sta al centro; una serie piatta non divide per zero', () => {
    const one = chartGeometry([m('2026-01-01', 'cmj', 36)], 300, 104, pad)
    expect(one.points[0].x).toBeCloseTo(150, 5); expect(Number.isFinite(one.points[0].y)).toBe(true); expect(one.area).toBe('')
    const flat = chartGeometry([m('2026-01-01', 'cmj', 36), m('2026-01-11', 'cmj', 36)], 300, 104, pad)
    expect(flat.points.every((p) => Number.isFinite(p.y))).toBe(true); expect(new Set(flat.points.map((p) => p.y)).size).toBe(1)
  })
  it('l’asse x segue i giorni veri, l’asse y è capovolto (più alto = più in alto) e i punti restano nel riquadro', () => {
    const g = chartGeometry([m('2026-01-01', 'cmj', 30), m('2026-01-11', 'cmj', 36), m('2026-02-10', 'cmj', 40)], 300, 104, pad)
    expect(g.points[0].x).toBe(8); expect(g.points[2].x).toBe(292)
    expect(g.points[1].x).toBeCloseTo(8 + (10 / 40) * 284, 5) // il 11 gennaio è a 10 giorni su 40
    expect(g.points[2].y).toBeLessThan(g.points[0].y)
    for (const p of g.points) { expect(p.y).toBeGreaterThanOrEqual(pad.t); expect(p.y).toBeLessThanOrEqual(104 - pad.b) }
    expect(g.path.startsWith('M')).toBe(true); expect(g.area.endsWith('Z')).toBe(true)
  })
})

describe('misurazioni nei dati', () => {
  const base = () => newDb(newAthlete('Anna'), 'x')
  it('lettura con validazione: data, valore e misura devono essere validi; le stringhe lunghe si accorciano', () => {
    const ok = { id: 'a', date: '2026-03-01', metric: 'cmj', value: 38.5 }
    expect(parseMeasurement(ok)).toMatchObject({ id: 'a', value: 38.5, metric: 'cmj' })
    for (const bad of [{ ...ok, date: '01/03/2026' }, { ...ok, date: '2026-13-45' }, { ...ok, value: 'x' }, { ...ok, value: NaN }, { ...ok, value: 1e9 }, { ...ok, metric: 'drago' }, { ...ok, id: '' }, { ...ok, metric: 'custom' }, null, 'x'])
      expect(parseMeasurement(bad), JSON.stringify(bad)).toBeNull()
    const c = parseMeasurement({ id: 'c', date: '2026-03-01', metric: 'custom', label: 'L'.repeat(100), unit: 'u'.repeat(50), value: 1, note: 'n'.repeat(500) })!
    expect(c.label!.length).toBe(40); expect(c.unit!.length).toBe(12); expect(c.note!.length).toBe(200)
  })
  it('sopravvive a salvataggio e rilettura; i valori non validi in un file vengono scartati; senza misurazioni il campo non c’è', () => {
    const db = upsertMeasurement(base(), newMeasurement({ date: '2026-03-01', metric: 'cmj', value: 38, note: 'ok' }), 'coach')
    const back = parseDb(JSON.parse(JSON.stringify(db)))
    expect(back.measurements?.map((x) => x.value)).toEqual([38])
    const dirty = parseDb({ athlete: { name: 'A' }, sessions: [], measurements: [{ id: 'z', date: 'ieri', metric: 'cmj', value: 1 }, { id: 'y', date: '2026-03-01', metric: 'cmj', value: 2 }] })
    expect(dirty.measurements?.map((x) => x.id)).toEqual(['y'])
    expect('measurements' in parseDb({ athlete: { name: 'A' }, sessions: [] })).toBe(false)
  })
  it('modifica e cancellazione: l’id resta, la cancellazione lascia una lapide e l’ultima misura toglie il campo', () => {
    let db = upsertMeasurement(base(), newMeasurement({ date: '2026-03-01', metric: 'cmj', value: 38 }), 'coach')
    const id = db.measurements![0].id
    db = upsertMeasurement(db, { ...db.measurements![0], value: 39 }, 'coach')
    expect(db.measurements!.length).toBe(1); expect(db.measurements![0].value).toBe(39)
    db = removeMeasurement(db, id, 'coach')
    expect(db.measurements).toBeUndefined(); expect(db.deleted[id]).toBeTruthy()
  })
  it('unione tra dispositivi: le misurazioni di entrambi restano; la cancellazione vale per tutti e non risorge', async () => {
    const A = upsertMeasurement(base(), newMeasurement({ date: '2026-03-01', metric: 'cmj', value: 38 }), 'a'); await wait()
    const B = upsertMeasurement({ ...base(), meta: { ...A.meta } }, newMeasurement({ date: '2026-03-08', metric: 'squat', value: 120 }), 'b')
    const both = mergeDb(A, B)
    expect(both.measurements!.map((x) => x.metric).sort()).toEqual(['cmj', 'squat'])
    await wait(); const withoutCmj = removeMeasurement(both, A.measurements![0].id, 'b')
    expect(mergeDb(withoutCmj, A).measurements!.map((x) => x.metric)).toEqual(['squat'])
    expect(mergeDb(A, withoutCmj).measurements!.map((x) => x.metric)).toEqual(['squat'])
  })
  it('un file riscritto da un client vecchio, senza il campo, non cancella le misurazioni già presenti', () => {
    const local = upsertMeasurement(base(), newMeasurement({ date: '2026-03-01', metric: 'cmj', value: 38 }), 'coach')
    const stale = parseDb({ ...JSON.parse(JSON.stringify(local)), measurements: undefined, meta: { ...local.meta, updatedAt: '2099-01-01T00:00:00.000Z' } })
    expect(stale.measurements).toBeUndefined()
    expect(mergeDb(local, stale).measurements?.length).toBe(1)
  })
  it('il numero di misurazioni ha un tetto', () => {
    let db = base()
    for (let i = 0; i < MAX_MEASUREMENTS + 20; i++) db = upsertMeasurement(db, { id: 'm' + i, date: '2026-01-01', metric: 'cmj', value: i, updatedAt: 'x' }, 'c')
    expect(db.measurements!.length).toBe(MAX_MEASUREMENTS)
  })
})
