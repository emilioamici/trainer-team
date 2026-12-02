import type { WorkoutBlock, WorkoutSession } from '../types'

/** Tipi di chilometri come nel foglio del coach: Q (qualità), F (fondo), M (medio), D+ (dislivello). */
export type KmType = 'Q' | 'F' | 'M'
export interface KmTotals { Q: number; F: number; M: number; D: number; tot: number }

const num = (s: string) => parseFloat(s.replace(',', '.'))

/** Metri di un blocco di corsa (distanza × serie; per le rep composte si somma dalle note). */
export const blockMeters = (b: WorkoutBlock): number => {
  const sets = Math.max(1, parseInt(b.sets ?? '1', 10) || 1)
  const m = /^([\d.,]+)\s*(km|m)\b/i.exec(b.distance ?? '')
  if (m) return (m[2].toLowerCase() === 'km' ? num(m[1]) * 1000 : num(m[1])) * sets
  if (b.sets && b.notes) {
    let tot = 0
    for (const x of b.notes.matchAll(/(\d+)\s*(?:@|forte|piano)/gi)) tot += +x[1]
    return tot * sets
  }
  return 0
}

export const blockType = (b: WorkoutBlock): KmType => {
  const text = `${b.title} ${b.notes ?? ''}`
  if (b.sets || /ripet|allung|forte|progressiv|interval/i.test(text)) return 'Q'
  if (/medio|soglia|gara/i.test(text)) return 'M'
  return 'F'
}

/** Km previsti da una seduta di corsa, divisi per tipo. */
export const plannedKm = (s: WorkoutSession): Record<KmType, number> => {
  const out: Record<KmType, number> = { Q: 0, F: 0, M: 0 }
  for (const b of s.blocks) out[blockType(b)] += blockMeters(b) / 1000
  return out
}

const empty = (): KmTotals => ({ Q: 0, F: 0, M: 0, D: 0, tot: 0 })
const round1 = (n: number) => Math.round(n * 10) / 10

/**
 * Km FATTI per tipo: i km reali della seduta (feedback) si ripartiscono come il piano; senza piano di corsa vanno su «fondo».
 * D+ è il dislivello letto dall'attività.
 */
export const kmTotals = (sessions: WorkoutSession[]): KmTotals => {
  const t = empty()
  for (const s of sessions) {
    const f = s.feedback
    if (!f || s.status === 'planned' || s.status === 'skipped' || !f.distanceKm) continue
    const p = plannedKm(s)
    if (!s.discipline.startsWith('run_') && p.Q + p.F + p.M === 0) continue // bici, vogatore ecc. non sono km di corsa
    const sum = p.Q + p.F + p.M
    if (sum > 0) { t.Q += (f.distanceKm * p.Q) / sum; t.F += (f.distanceKm * p.F) / sum; t.M += (f.distanceKm * p.M) / sum }
    else t.F += f.distanceKm
    t.D += f.elevGain ?? 0
    t.tot += f.distanceKm
  }
  return { Q: round1(t.Q), F: round1(t.F), M: round1(t.M), D: Math.round(t.D), tot: round1(t.tot) }
}

/** Km previsti (totale) di un insieme di sedute. */
export const plannedTotalKm = (sessions: WorkoutSession[]): number => {
  let t = 0
  for (const s of sessions) { const p = plannedKm(s); t += p.Q + p.F + p.M }
  return round1(t)
}

// ---------- ritmi e confronto con il piano ----------
/** «3'45''» → 225; «4'20''/25''» → 222,5 (media dell'intervallo); «3'40/45''» → 222,5. */
export const paceSeconds = (p: string | undefined): number | undefined => {
  if (!p) return undefined
  const m = /^(\d+)'(\d{1,2})?(?:'')?(?:"|'')?\s*(?:[/-]\s*(?:(\d+)')?(\d{1,2})(?:''|")?)?$/.exec(p.replace(/\s*\/\s*km$/i, '').replace(/\s/g, '').replace(/″/g, '"'))
  if (!m) return undefined
  const a = +m[1] * 60 + (m[2] ? +m[2] : 0)
  if (m[4] === undefined) return a
  const b = (m[3] ? +m[3] : +m[1]) * 60 + +m[4]
  return (a + b) / 2
}

export interface CompareRow { label: string; target?: number; actual: number; delta?: number }
export interface Comparison { plannedKm: number; actualKm?: number; rows: CompareRow[] }

/**
 * Previsto contro fatto: km previsti e fatti; per i blocchi a ripetute con ritmo si abbinano i parziali del file
 * (stessa distanza ±20 %, nell'ordine) e si dà lo scarto in secondi al km (negativo = più veloce del previsto).
 */
export const compareToPlan = (s: WorkoutSession): Comparison | null => {
  const f = s.feedback
  const planned = plannedKm(s)
  const pk = round1(planned.Q + planned.F + planned.M)
  if (!f || (!f.distanceKm && !f.laps?.length) || (!pk && !f.laps)) return null
  const rows: CompareRow[] = []
  const laps = [...(f.laps ?? [])]
  let cursor = 0
  for (const b of s.blocks) {
    const sets = parseInt(b.sets ?? '', 10)
    const dist = /^([\d.,]+)\s*(km|m)\b/i.exec(b.distance ?? '')
    const target = paceSeconds(b.pace)
    if (!sets || sets < 2 || !dist || target === undefined) continue
    const meters = dist[2].toLowerCase() === 'km' ? num(dist[1]) * 1000 : num(dist[1])
    const found: { t: number; d: number }[] = []
    for (let i = cursor; i < laps.length && found.length < sets; i++) {
      if (Math.abs(laps[i].d - meters) <= meters * 0.2) { found.push(laps[i]); cursor = i + 1 }
    }
    if (found.length !== sets) continue
    found.forEach((l, i) => {
      const actual = l.t / (l.d / 1000)
      rows.push({ label: `${b.title} ${i + 1}/${sets}`, target, actual, delta: Math.round(actual - target) })
    })
  }
  return { plannedKm: pk, actualKm: f.distanceKm, rows }
}
