import { locale, T, t } from '../i18n'
import type { Measurement } from '../types'
import { diffDays } from './dates'

export type Better = 'higher' | 'lower' | 'none'
export interface MetricDef { id: string; label: string; unit: string; better: Better; decimals: number }

/** Misure predefinite. Il valore migliore è il più alto (salto, massimali) o il più basso (tempi). */
export const METRICS: MetricDef[] = [
  { id: 'cmj', label: T('Salto verticale (CMJ)'), unit: 'cm', better: 'higher', decimals: 1 },
  { id: 'sprint10', label: T('Sprint 10 m'), unit: 's', better: 'lower', decimals: 2 },
  { id: 'agility', label: T('Test 5-10-5'), unit: 's', better: 'lower', decimals: 2 },
  { id: 'squat', label: T('Massimale squat'), unit: 'kg', better: 'higher', decimals: 1 },
  { id: 'bench', label: T('Massimale panca'), unit: 'kg', better: 'higher', decimals: 1 },
  { id: 'pullups', label: T('Trazioni massime'), unit: T('rip.'), better: 'higher', decimals: 0 },
  { id: 'bodyweight', label: T('Peso corporeo'), unit: 'kg', better: 'none', decimals: 1 },
]
export const CUSTOM_METRIC = 'custom'
export const MAX_MEASUREMENTS = 2000

const ISO = /^\d{4}-\d{2}-\d{2}$/
export const isIsoDate = (s: unknown): s is string => typeof s === 'string' && ISO.test(s) && !Number.isNaN(Date.parse(s))

/** Chiave della serie a cui appartiene una misurazione (le misure personalizzate si raggruppano per nome). */
export const seriesKey = (m: Pick<Measurement, 'metric' | 'label'>): string => (m.metric === CUSTOM_METRIC ? `custom:${(m.label ?? '').trim().toLowerCase()}` : m.metric)

export interface SeriesInfo { key: string; label: string; unit: string; better: Better; decimals: number }
export const seriesInfo = (m: Pick<Measurement, 'metric' | 'label' | 'unit'>): SeriesInfo => {
  const preset = METRICS.find((x) => x.id === m.metric)
  if (preset) return { key: preset.id, label: t(preset.label), unit: preset.unit.startsWith('rip') ? t(preset.unit) : preset.unit, better: preset.better, decimals: preset.decimals }
  return { key: seriesKey(m), label: (m.label ?? '').trim(), unit: (m.unit ?? '').trim(), better: 'none', decimals: 2 }
}

export interface Series extends SeriesInfo {
  points: Measurement[] // dal più vecchio al più recente
  latest: Measurement
  previous: Measurement | null
  best: Measurement
  /** variazione rispetto alla misura precedente */
  delta: number | null
  /** true se la variazione è un miglioramento, false se un peggioramento, null se uguale o senza giudizio (es. peso corporeo) */
  improved: boolean | null
}

/** Raggruppa le misurazioni per serie: ogni serie con ultimo valore, variazione, record. Le serie più aggiornate per prime. */
export const groupSeries = (ms: Measurement[]): Series[] => {
  const map = new Map<string, Measurement[]>()
  for (const m of ms) { const k = seriesKey(m); map.set(k, [...(map.get(k) ?? []), m]) }
  const out: Series[] = []
  for (const list of map.values()) {
    const points = [...list].sort((a, b) => a.date.localeCompare(b.date) || a.updatedAt.localeCompare(b.updatedAt))
    const info = seriesInfo(points[points.length - 1])
    if (!info.label) continue
    const latest = points[points.length - 1]
    const previous = points.length > 1 ? points[points.length - 2] : null
    const best = info.better === 'lower' ? points.reduce((a, b) => (b.value < a.value ? b : a)) : points.reduce((a, b) => (b.value > a.value ? b : a))
    const delta = previous ? Math.round((latest.value - previous.value) * 1e6) / 1e6 : null
    const improved = delta === null || delta === 0 || info.better === 'none' ? null : info.better === 'higher' ? delta > 0 : delta < 0
    out.push({ ...info, points, latest, previous, best, delta, improved })
  }
  return out.sort((a, b) => b.latest.date.localeCompare(a.latest.date) || a.label.localeCompare(b.label))
}

export const fmtNumber = (v: number, decimals: number) => new Intl.NumberFormat(locale(), { maximumFractionDigits: decimals, minimumFractionDigits: 0 }).format(v)
export const fmtSigned = (v: number, decimals: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmtNumber(Math.abs(v), decimals)}`

// ---------- grafico (funzione pura, testata) ----------
export interface ChartPoint { x: number; y: number; m: Measurement }
export interface ChartGeometry { points: ChartPoint[]; path: string; area: string; min: number; max: number }

/** Posizioni dei punti in un riquadro w×h con margine pad: asse x proporzionale ai giorni, asse y con un po' d'aria sopra e sotto. */
export const chartGeometry = (pts: Measurement[], w: number, h: number, pad: { l: number; r: number; t: number; b: number }): ChartGeometry => {
  const innerW = w - pad.l - pad.r, innerH = h - pad.t - pad.b
  const vals = pts.map((p) => p.value)
  let min = Math.min(...vals), max = Math.max(...vals)
  if (!pts.length) return { points: [], path: '', area: '', min: 0, max: 0 }
  if (min === max) { const d = Math.abs(min) * 0.05 || 1; min -= d; max += d } else { const d = (max - min) * 0.15; min -= d; max += d }
  const t0 = pts[0].date, span = Math.max(1, diffDays(pts[pts.length - 1].date, t0))
  const points = pts.map((m) => ({
    m,
    x: pad.l + (pts.length === 1 ? innerW / 2 : (diffDays(m.date, t0) / span) * innerW),
    y: pad.t + (1 - (m.value - min) / (max - min)) * innerH,
  }))
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
  const base = (pad.t + innerH).toFixed(1)
  const area = points.length > 1 ? `${path} L${points[points.length - 1].x.toFixed(1)} ${base} L${points[0].x.toFixed(1)} ${base} Z` : ''
  return { points, path, area, min, max }
}
