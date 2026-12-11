import type { Discipline, PhaseResult, Split, WorkoutBlock, WorkoutSession } from '../types'

/** Dati minimi che il Worker passa dall'elenco delle attività Strava. */
export interface StravaActivity { id: number; name: string; sport: string; date: string; distanceM: number; movingS: number; elapsedS: number }
export interface StravaLap { i: number; name: string; distanceM: number; movingS: number }
export type Phase = 'warmup' | 'main' | 'cooldown'
export type LapPhase = Phase | 'skip'

const RUN_SPORTS = ['Run', 'TrailRun', 'VirtualRun']
/** Corse (a piedi) oppure tutte le altre attività (palestra, bici, nuoto…). */
export const filterBySport = (acts: StravaActivity[], run: boolean): StravaActivity[] => acts.filter((a) => RUN_SPORTS.includes(a.sport) === run)
export const isRunSport = (sport: string): boolean => RUN_SPORTS.includes(sport)
/** Allenamento libero importato da Strava: le corse diventano un fondo lento, il resto (palestra, bici, nuoto…) potenziamento. L'atleta può cambiarlo prima di salvare. */
export const disciplineFor = (sport: string): Discipline => (isRunSport(sport) ? 'fondo_lento' : 'potenziamento')

const p2 = (n: number) => String(n).padStart(2, '0')

/** Tempo come m:ss (o h:mm:ss). */
export const clock = (sec: number): string => { const s = Math.round(sec); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h}:${p2(m)}:${p2(s % 60)}` : `${m}:${p2(s % 60)}` }

/** Passo al km come testo («5:30 /km»); vuoto se non c'è distanza. */
export const paceOf = (distanceM: number, movingS: number): string | undefined => {
  if (!(distanceM > 0) || !(movingS > 0)) return undefined
  const total = Math.round(movingS / (distanceM / 1000))
  return `${Math.floor(total / 60)}:${p2(total % 60)} /km`
}

export const resultOf = (distanceM: number, movingS: number): PhaseResult => ({
  distanceKm: distanceM > 0 ? Math.round(distanceM / 10) / 100 : undefined,
  durationMin: movingS > 0 ? Math.round(movingS / 60) : undefined,
  avgPace: paceOf(distanceM, movingS),
})

/** Giri come split (tempo e passo di ognuno); con un solo giro non aggiungono nulla. */
export const splitsOf = (laps: StravaLap[]): Split[] | undefined =>
  laps.length > 1 ? laps.filter((l) => l.distanceM > 0 || l.movingS > 0).map((l) => ({ distanceM: l.distanceM, sec: l.movingS, pace: paceOf(l.distanceM, l.movingS) })) : undefined

/** Assegnazione iniziale dei giri: il primo è warm up, l'ultimo cool down, in mezzo il main set (con meno di 3 giri è tutto main set). */
export const autoPhases = (laps: StravaLap[]): LapPhase[] =>
  laps.map((_, i) => (laps.length < 3 ? 'main' : i === 0 ? 'warmup' : i === laps.length - 1 ? 'cooldown' : 'main'))

/** Somma i giri assegnati a ogni fase (i giri «skip» restano fuori). */
export const phaseResults = (laps: StravaLap[], assign: LapPhase[]): Partial<Record<Phase, PhaseResult>> => {
  const out: Partial<Record<Phase, PhaseResult>> = {}
  for (const ph of ['warmup', 'main', 'cooldown'] as const) {
    let d = 0, s = 0, n = 0
    const mine: StravaLap[] = []
    laps.forEach((l, i) => { if (assign[i] === ph) { d += l.distanceM; s += l.movingS; n++; mine.push(l) } })
    if (n) { const sp = splitsOf(mine); out[ph] = { ...resultOf(d, s), ...(sp ? { splits: sp } : {}) } }
  }
  return out
}

/** Un'attività Strava per ogni fase (es. tre registrazioni separate): risultato di ogni fase e totali dell'allenamento. */
export const combineActivities = (byPhase: Partial<Record<Phase, StravaActivity>>): { total: PhaseResult; phases: Partial<Record<Phase, PhaseResult>> } => {
  const phases: Partial<Record<Phase, PhaseResult>> = {}
  let d = 0, s = 0
  for (const ph of ['warmup', 'main', 'cooldown'] as const) {
    const a = byPhase[ph]
    if (!a) continue
    phases[ph] = resultOf(a.distanceM, a.movingS)
    d += a.distanceM; s += a.movingS
  }
  return { total: resultOf(d, s), phases }
}

/** «12 km», «1,5 km», «400 m» → chilometri; undefined se non si capisce. */
export const parseKm = (text: string | undefined): number | undefined => {
  const m = /(\d+(?:[.,]\d+)?)\s*(km|m)\b/i.exec(text ?? '')
  if (!m) return undefined
  const v = parseFloat(m[1].replace(',', '.'))
  return m[2].toLowerCase() === 'km' ? v : v / 1000
}

/** Chilometri previsti da un elenco di blocchi (distanza × ripetizioni). */
const blocksKm = (blocks: WorkoutBlock[]): number | undefined => {
  let tot = 0
  for (const b of blocks) {
    const d = parseKm(b.distance)
    if (d === undefined) continue
    const n = parseInt(b.reps ?? '', 10) || parseInt(b.sets ?? '', 10) || 1
    tot += d * n
  }
  return tot > 0 ? tot : undefined
}

/** Chilometri previsti dall'allenamento (obiettivo dei fondi o somma dei blocchi) e da ogni fase. */
export const plannedKm = (s: Pick<WorkoutSession, 'discipline' | 'target' | 'blocks'>): { km?: number; phases: Partial<Record<Phase, number>> } => {
  const phases: Partial<Record<Phase, number>> = {}
  for (const ph of ['warmup', 'main', 'cooldown'] as const) { const k = blocksKm(s.blocks.filter((b) => b.phase === ph)); if (k) phases[ph] = k }
  return { km: parseKm(s.target?.distance) ?? blocksKm(s.blocks), phases }
}

export type Match = 'good' | 'near' | 'none'
/** Verde: stessa data e distanza simile (±20%; senza distanza prevista conta la data). Giallo: distanza simile ma in un altro giorno. */
export const matchLevel = (a: StravaActivity, planDate: string, km: number | undefined, tol = 0.2): Match => {
  const distOk = !km || (a.distanceM > 0 && Math.abs(a.distanceM / 1000 - km) / km <= tol)
  if (!distOk) return 'none'
  return a.date.slice(0, 10) === planDate ? 'good' : 'near'
}
