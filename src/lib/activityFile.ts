import type { LapSummary, WorkoutFeedback } from '../types'

/** Riepilogo di un'attività letto da un file Garmin/Strava (FIT, GPX o TCX). Tutto avviene sul dispositivo. */
export interface ActivityData {
  durationSec: number
  distanceM: number
  elevGain?: number
  avgHr?: number
  maxHr?: number
  /** passi al minuto */
  cadence?: number
  laps: LapSummary[]
  startTime?: string
}

export const fmtPace = (secPerKm: number): string => {
  if (!Number.isFinite(secPerKm) || secPerKm <= 0) return ''
  const s = Math.round(secPerKm)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Il campo del feedback ricavato dall'attività. */
export const activityToFeedback = (a: ActivityData): Partial<WorkoutFeedback> => {
  const km = a.distanceM / 1000
  return {
    durationMin: a.durationSec ? Math.round(a.durationSec / 60) : undefined,
    timeSec: a.durationSec || undefined,
    distanceKm: km ? Math.round(km * 100) / 100 : undefined,
    avgPace: km > 0 && a.durationSec ? fmtPace(a.durationSec / km) : undefined,
    elevGain: a.elevGain ? Math.round(a.elevGain) : undefined,
    avgHr: a.avgHr ? Math.round(a.avgHr) : undefined,
    maxHr: a.maxHr ? Math.round(a.maxHr) : undefined,
    cadence: a.cadence ? Math.round(a.cadence) : undefined,
    laps: a.laps.length ? a.laps.slice(0, 300) : undefined,
  }
}

// ---------------------------------------------------------------- FIT
const INVALID = { 1: 0xff, 2: 0xffff, 4: 0xffffffff } as const

export const parseFit = (buf: ArrayBuffer): ActivityData => {
  const v = new DataView(buf)
  const headerSize = v.getUint8(0)
  const dataSize = v.getUint32(4, true)
  if (headerSize < 12 || String.fromCharCode(v.getUint8(8), v.getUint8(9), v.getUint8(10), v.getUint8(11)) !== '.FIT') throw new Error('Non è un file FIT')
  const end = Math.min(buf.byteLength, headerSize + dataSize)
  type Def = { little: boolean; msg: number; fields: { num: number; size: number }[]; dev: number }
  const defs = new Map<number, Def>()
  const laps: LapSummary[] = []
  const ses: Record<number, number> = {}
  const recs: { t?: number; dist?: number; hr?: number; alt?: number; cad?: number }[] = []
  let pos = headerSize
  while (pos < end) {
    const h = v.getUint8(pos++)
    if (h & 0x80) {
      const d = defs.get((h >> 5) & 3)
      if (!d) throw new Error('File FIT non valido')
      pos = readData(d, pos)
      continue
    }
    const local = h & 0x0f
    if (h & 0x40) {
      pos++ // riservato
      const little = v.getUint8(pos++) === 0
      const msg = v.getUint16(pos, little); pos += 2
      const n = v.getUint8(pos++)
      const fields: Def['fields'] = []
      for (let i = 0; i < n; i++) { fields.push({ num: v.getUint8(pos), size: v.getUint8(pos + 1) }); pos += 3 }
      let dev = 0
      if (h & 0x20) { const nd = v.getUint8(pos++); for (let i = 0; i < nd; i++) { dev += v.getUint8(pos + 1); pos += 3 } }
      defs.set(local, { little, msg, fields, dev })
    } else {
      const d = defs.get(local)
      if (!d) throw new Error('File FIT non valido')
      pos = readData(d, pos)
    }
  }

  function readData(d: Def, p0: number): number {
    let p = p0
    const val: Record<number, number> = {}
    for (const f of d.fields) {
      if (f.size === 1 || f.size === 2 || f.size === 4) {
        const x = f.size === 1 ? v.getUint8(p) : f.size === 2 ? v.getUint16(p, d.little) : v.getUint32(p, d.little)
        if (x !== INVALID[f.size]) val[f.num] = x
      }
      p += f.size
    }
    p += d.dev
    if (d.msg === 20) recs.push({ t: val[253], dist: val[5] !== undefined ? val[5] / 100 : undefined, hr: val[3], cad: val[4], alt: val[78] !== undefined ? val[78] / 5 - 500 : val[2] !== undefined ? val[2] / 5 - 500 : undefined })
    else if (d.msg === 19) {
      const dist = val[9] !== undefined ? val[9] / 100 : 0
      const time = (val[8] ?? val[7] ?? 0) / 1000
      if (dist > 0 && time > 0) laps.push({ d: Math.round(dist), t: Math.round(time), ...(val[15] ? { hr: val[15] } : {}) })
    } else if (d.msg === 18) for (const k of Object.keys(val)) ses[+k] = val[+k]
    return p
  }

  const sport = ses[5]
  const cadRaw = ses[18]
  const hrs = recs.map((r) => r.hr).filter((x): x is number => !!x)
  let distanceM = ses[9] !== undefined ? ses[9] / 100 : Math.max(0, ...recs.map((r) => r.dist ?? 0))
  let durationSec = (ses[8] ?? ses[7] ?? 0) / 1000
  if (!durationSec && recs.length > 1 && recs[0].t !== undefined) durationSec = (recs[recs.length - 1].t ?? 0) - recs[0].t
  let elev = ses[22]
  if (elev === undefined) { elev = 0; let prev: number | undefined; for (const r of recs) { if (r.alt === undefined) continue; if (prev !== undefined && r.alt > prev) elev += r.alt - prev; prev = r.alt } }
  const cadences = recs.map((r) => r.cad).filter((x): x is number => !!x)
  const avgCad = cadRaw ?? (cadences.length ? cadences.reduce((a, b) => a + b, 0) / cadences.length : undefined)
  if (!distanceM && laps.length) distanceM = laps.reduce((a, l) => a + l.d, 0)
  return {
    durationSec: Math.round(durationSec), distanceM: Math.round(distanceM), elevGain: elev ? Math.round(elev) : undefined,
    avgHr: ses[16] ?? (hrs.length ? hrs.reduce((a, b) => a + b, 0) / hrs.length : undefined),
    maxHr: ses[17] ?? (hrs.length ? Math.max(...hrs) : undefined),
    cadence: avgCad ? (sport === 1 ? avgCad * 2 : avgCad) : undefined, // corsa: il FIT conta i passi di una gamba
    laps,
  }
}

// ---------------------------------------------------------------- GPX / TCX
const num = (s: string | undefined) => (s === undefined ? undefined : parseFloat(s))
const tag = (xml: string, name: string) => num(new RegExp(`<(?:\\w+:)?${name}>\\s*([-\\d.]+)`, 'i').exec(xml)?.[1])
const hav = (a: [number, number], b: [number, number]) => {
  const R = 6371000, rad = Math.PI / 180
  const dLat = (b[0] - a[0]) * rad, dLon = (b[1] - a[1]) * rad
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(x))
}

export const parseGpx = (xml: string): ActivityData => {
  const pts = [...xml.matchAll(/<trkpt\b[^>]*\blat="([-\d.]+)"[^>]*\blon="([-\d.]+)"[^>]*>([\s\S]*?)<\/trkpt>/gi)]
  if (pts.length < 2) throw new Error('GPX senza punti')
  let dist = 0, elev = 0
  let prev: [number, number] | undefined
  let prevEle: number | undefined
  const hrs: number[] = [], cads: number[] = []
  const times: number[] = []
  const cum: { d: number; t: number; hr?: number }[] = []
  for (const m of pts) {
    const p: [number, number] = [parseFloat(m[1]), parseFloat(m[2])]
    if (prev) dist += hav(prev, p)
    prev = p
    const ele = tag(m[3], 'ele')
    if (ele !== undefined) { if (prevEle !== undefined && ele > prevEle + 0.5) elev += ele - prevEle; prevEle = ele }
    const time = /<time>\s*([^<\s]+)/i.exec(m[3])?.[1]
    const t = time ? Date.parse(time) / 1000 : NaN
    const hr = tag(m[3], 'hr'); const cad = tag(m[3], 'cad')
    if (hr) hrs.push(hr)
    if (cad) cads.push(cad)
    if (!Number.isNaN(t)) { times.push(t); cum.push({ d: dist, t, hr }) }
  }
  const dur = times.length > 1 ? times[times.length - 1] - times[0] : 0
  // parziali di 1 km dai punti
  const laps: LapSummary[] = []
  let startD = 0, startT = times[0], lapHr: number[] = []
  for (const c of cum) {
    if (c.hr) lapHr.push(c.hr)
    if (c.d - startD >= 1000) {
      laps.push({ d: Math.round(c.d - startD), t: Math.round(c.t - startT), ...(lapHr.length ? { hr: Math.round(lapHr.reduce((a, b) => a + b, 0) / lapHr.length) } : {}) })
      startD = c.d; startT = c.t; lapHr = []
    }
  }
  const cadAvg = cads.length ? cads.reduce((a, b) => a + b, 0) / cads.length : undefined
  return {
    durationSec: Math.round(dur), distanceM: Math.round(dist), elevGain: elev ? Math.round(elev) : undefined,
    avgHr: hrs.length ? hrs.reduce((a, b) => a + b, 0) / hrs.length : undefined, maxHr: hrs.length ? Math.max(...hrs) : undefined,
    cadence: cadAvg ? (cadAvg < 120 ? cadAvg * 2 : cadAvg) : undefined, laps,
  }
}

export const parseTcx = (xml: string): ActivityData => {
  const lapsXml = xml.split(/<Lap\b/i).slice(1)
  if (!lapsXml.length) throw new Error('TCX senza giri')
  const laps: LapSummary[] = []
  let dur = 0, dist = 0, elev = 0, prevEle: number | undefined
  const hrAvg: number[] = [], hrMax: number[] = [], cads: number[] = []
  for (const l of lapsXml) {
    const t = tag(l, 'TotalTimeSeconds') ?? 0
    const d = tag(l, 'DistanceMeters') ?? 0
    const hr = num(/<AverageHeartRateBpm>\s*<Value>\s*(\d+)/i.exec(l)?.[1])
    const mx = num(/<MaximumHeartRateBpm>\s*<Value>\s*(\d+)/i.exec(l)?.[1])
    const cad = tag(l, 'Cadence')
    dur += t; dist += d
    if (hr) hrAvg.push(hr)
    if (mx) hrMax.push(mx)
    if (cad) cads.push(cad)
    for (const m of l.matchAll(/<AltitudeMeters>\s*([-\d.]+)/gi)) {
      const e = parseFloat(m[1])
      if (prevEle !== undefined && e > prevEle + 0.5) elev += e - prevEle
      prevEle = e
    }
    if (d > 0 && t > 0) laps.push({ d: Math.round(d), t: Math.round(t), ...(hr ? { hr } : {}) })
  }
  const cad = cads.length ? cads.reduce((a, b) => a + b, 0) / cads.length : undefined
  return {
    durationSec: Math.round(dur), distanceM: Math.round(dist), elevGain: elev ? Math.round(elev) : undefined,
    avgHr: hrAvg.length ? hrAvg.reduce((a, b) => a + b, 0) / hrAvg.length : undefined, maxHr: hrMax.length ? Math.max(...hrMax) : undefined,
    cadence: cad ? (cad < 120 ? cad * 2 : cad) : undefined, laps,
  }
}

/** Riconosce il formato dal contenuto e legge l'attività. */
export const parseActivityFile = (buf: ArrayBuffer): ActivityData => {
  const head = new Uint8Array(buf.slice(0, 16))
  if (head.length >= 12 && String.fromCharCode(head[8], head[9], head[10], head[11]) === '.FIT') return parseFit(buf)
  const text = new TextDecoder().decode(buf)
  if (/<TrainingCenterDatabase|<Lap\b/i.test(text)) return parseTcx(text)
  if (/<gpx\b/i.test(text)) return parseGpx(text)
  throw new Error('Formato non riconosciuto: usa un file FIT, GPX o TCX')
}
