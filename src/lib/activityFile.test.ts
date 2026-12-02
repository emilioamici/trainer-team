import { describe, expect, it } from 'vitest'
import { activityToFeedback, fmtPace, parseActivityFile, parseFit, parseGpx, parseTcx } from './activityFile'

/** Costruisce un FIT minimo: definizioni + messaggi dati (little endian). */
const fit = (parts: number[][]) => {
  const body = parts.flat()
  const h = [12, 0x10, 0x00, 0x00, body.length & 255, (body.length >> 8) & 255, 0, 0, 0x2e, 0x46, 0x49, 0x54]
  return new Uint8Array([...h, ...body, 0, 0]).buffer
}
const u32 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255]
const u16 = (n: number) => [n & 255, (n >> 8) & 255]
const def = (local: number, msg: number, fields: [number, number, number][]) => [0x40 | local, 0, 0, ...u16(msg), fields.length, ...fields.flat()]

const sample = () =>
  fit([
    def(0, 19, [[253, 4, 0x86], [9, 4, 0x86], [8, 4, 0x86], [15, 1, 2]]), // lap
    [0, ...u32(1), ...u32(100000), ...u32(300000), 150], // 1000 m in 300 s
    [0, ...u32(2), ...u32(100000), ...u32(270000), 160],
    def(1, 18, [[7, 4, 0x86], [8, 4, 0x86], [9, 4, 0x86], [22, 2, 0x84], [16, 1, 2], [17, 1, 2], [18, 1, 2], [5, 1, 0]]), // session
    [1, ...u32(600000), ...u32(570000), ...u32(200000), ...u16(35), 155, 180, 85, 1], // 2000 m, 570 s, corsa
  ])

describe('FIT', () => {
  it('legge sessione e giri', () => {
    const a = parseFit(sample())
    expect(a).toMatchObject({ durationSec: 570, distanceM: 2000, elevGain: 35, avgHr: 155, maxHr: 180, cadence: 170 }) // 85 per gamba ×2
    expect(a.laps).toEqual([{ d: 1000, t: 300, hr: 150 }, { d: 1000, t: 270, hr: 160 }])
  })
  it('conversione in campi del feedback', () => {
    const f = activityToFeedback(parseFit(sample()))
    expect(f).toMatchObject({ durationMin: 10, timeSec: 570, distanceKm: 2, avgPace: '4:45', elevGain: 35, avgHr: 155, maxHr: 180, cadence: 170 })
    expect(f.laps).toHaveLength(2)
  })
  it('riconosce il formato e rifiuta il resto', () => {
    expect(parseActivityFile(sample()).distanceM).toBe(2000)
    expect(() => parseActivityFile(new TextEncoder().encode('ciao').buffer)).toThrow()
    expect(() => parseFit(new Uint8Array(20).buffer)).toThrow()
  })
  it('definizione mancante → errore, non loop', () => {
    expect(() => parseFit(fit([[0, ...u32(1)]]))).toThrow()
  })
})

const gpx = () => {
  const pt = (i: number) => `<trkpt lat="${43 + i * 0.0045}" lon="12"><ele>${100 + (i % 2) * 4}</ele><time>2026-03-02T07:${String(i).padStart(2, '0')}:00Z</time><extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>${150 + i}</gpxtpx:hr><gpxtpx:cad>85</gpxtpx:cad></gpxtpx:TrackPointExtension></extensions></trkpt>`
  return `<gpx><trk><trkseg>${[0, 1, 2, 3].map(pt).join('')}</trkseg></trk></gpx>`
}
describe('GPX', () => {
  it('distanza, tempo, dislivello, battiti e giri da 1 km', () => {
    const a = parseGpx(gpx())
    expect(a.durationSec).toBe(180)
    expect(a.distanceM).toBeGreaterThan(1450); expect(a.distanceM).toBeLessThan(1550) // 3 × 0,0045° ≈ 1,5 km
    expect(a.avgHr).toBeCloseTo(151.5, 0)
    expect(a.maxHr).toBe(153)
    expect(a.cadence).toBe(170)
    expect(a.elevGain).toBeGreaterThan(0)
    expect(a.laps.length).toBeGreaterThanOrEqual(1)
    expect(() => parseGpx('<gpx></gpx>')).toThrow()
  })
})

describe('TCX', () => {
  it('giri con distanza, tempo e battiti', () => {
    const lap = (t: number, d: number, hr: number) => `<Lap StartTime="x"><TotalTimeSeconds>${t}</TotalTimeSeconds><DistanceMeters>${d}</DistanceMeters><AverageHeartRateBpm><Value>${hr}</Value></AverageHeartRateBpm><MaximumHeartRateBpm><Value>${hr + 20}</Value></MaximumHeartRateBpm><Cadence>86</Cadence></Lap>`
    const a = parseActivityFile(new TextEncoder().encode(`<TrainingCenterDatabase>${lap(105, 400, 170)}${lap(110, 400, 175)}</TrainingCenterDatabase>`).buffer)
    expect(a).toMatchObject({ durationSec: 215, distanceM: 800, maxHr: 195, cadence: 172 })
    expect(a.laps).toEqual([{ d: 400, t: 105, hr: 170 }, { d: 400, t: 110, hr: 175 }])
    expect(parseTcx('<Lap></Lap>').laps).toEqual([])
  })
})

describe('passo', () => { it('formatta', () => { expect(fmtPace(272)).toBe('4:32'); expect(fmtPace(0)).toBe('') }) })
