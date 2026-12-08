import type { PhaseResult } from '../types'

/** Dati minimi che il Worker passa dall'elenco delle attività Strava. */
export interface StravaActivity { id: number; name: string; sport: string; date: string; distanceM: number; movingS: number; elapsedS: number }
export interface StravaLap { i: number; name: string; distanceM: number; movingS: number }
export type Phase = 'warmup' | 'main' | 'cooldown'
export type LapPhase = Phase | 'skip'

const RUN_SPORTS = ['Run', 'TrailRun', 'VirtualRun']
/** Corse (a piedi) oppure tutte le altre attività (palestra, bici, nuoto…). */
export const filterBySport = (acts: StravaActivity[], run: boolean): StravaActivity[] => acts.filter((a) => RUN_SPORTS.includes(a.sport) === run)

const p2 = (n: number) => String(n).padStart(2, '0')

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

/** Assegnazione iniziale dei giri: il primo è warm up, l'ultimo cool down, in mezzo il main set (con meno di 3 giri è tutto main set). */
export const autoPhases = (laps: StravaLap[]): LapPhase[] =>
  laps.map((_, i) => (laps.length < 3 ? 'main' : i === 0 ? 'warmup' : i === laps.length - 1 ? 'cooldown' : 'main'))

/** Somma i giri assegnati a ogni fase (i giri «skip» restano fuori). */
export const phaseResults = (laps: StravaLap[], assign: LapPhase[]): Partial<Record<Phase, PhaseResult>> => {
  const out: Partial<Record<Phase, PhaseResult>> = {}
  for (const ph of ['warmup', 'main', 'cooldown'] as const) {
    let d = 0, s = 0, n = 0
    laps.forEach((l, i) => { if (assign[i] === ph) { d += l.distanceM; s += l.movingS; n++ } })
    if (n) out[ph] = resultOf(d, s)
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
