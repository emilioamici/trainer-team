import type { WorkoutSession } from '../types'
import { fmtPace } from './activityFile'

/** «39:38», «1:28:15», «1h28'15''», «3938» no → secondi; null se non valido. */
export const parseDuration = (raw: string | undefined | null): number | null => {
  const s = (raw ?? '').trim().replace(/[’′]/g, "'").replace(/[″”“]/g, '"')
  if (!s) return null
  let m = /^(\d+):(\d{1,2}):(\d{1,2})$/.exec(s)
  if (m) return +m[1] * 3600 + +m[2] * 60 + +m[3]
  m = /^(\d+):(\d{1,2})$/.exec(s)
  if (m) return +m[1] * 60 + +m[2]
  m = /^(?:(\d+)\s*h\s*)?(\d+)\s*'\s*(?:(\d{1,2})\s*(?:''|")?)?$/i.exec(s)
  if (m) return (m[1] ? +m[1] * 3600 : 0) + +m[2] * 60 + (m[3] ? +m[3] : 0)
  return null
}

export const fmtDuration = (sec: number): string => {
  const t = Math.round(sec)
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const s = t % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`
}

export const STANDARD_DISTANCES = [
  { km: 5, label: '5 km' },
  { km: 10, label: '10 km' },
  { km: 21.0975, label: 'Mezza maratona' },
  { km: 42.195, label: 'Maratona' },
] as const

/** Distanza standard più vicina (±3 %), altrimenti la distanza stessa. */
export const distanceKey = (km: number): { key: string; label: string; std: boolean } => {
  for (const d of STANDARD_DISTANCES) if (Math.abs(km - d.km) <= d.km * 0.03) return { key: String(d.km), label: d.label, std: true }
  const r = Math.round(km * 10) / 10
  return { key: String(r), label: `${r.toString().replace('.', ',')} km`, std: false }
}

export interface RaceResult {
  session: WorkoutSession
  distanceKm: number
  timeSec: number
  paceSec: number
  label: string
  std: boolean
  goalSec?: number
}

export const raceResults = (sessions: WorkoutSession[]): RaceResult[] =>
  sessions
    .filter((s) => s.race && (s.status === 'done' || s.status === 'partial') && (s.feedback?.timeSec ?? 0) > 0)
    .map((s) => {
      const distanceKm = s.race!.distanceKm
      const timeSec = s.feedback!.timeSec!
      const k = distanceKey(distanceKm)
      return { session: s, distanceKm, timeSec, paceSec: timeSec / distanceKm, label: k.label, std: k.std, goalSec: s.race!.goalSec }
    })
    .sort((a, b) => b.session.date.localeCompare(a.session.date))

/** Primati personali: il tempo migliore per distanza (standard o uguale arrotondata). */
export const personalBests = (results: RaceResult[]): RaceResult[] => {
  const best = new Map<string, RaceResult>()
  for (const r of results) {
    const k = distanceKey(r.distanceKm).key
    const cur = best.get(k)
    if (!cur || r.timeSec < cur.timeSec) best.set(k, r)
  }
  return [...best.values()].sort((a, b) => a.distanceKm - b.distanceKm)
}

export const daysUntil = (date: string, today: string): number =>
  Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000)

/** La prossima gara in programma (oggi compreso). */
export const nextRace = (sessions: WorkoutSession[], today: string): WorkoutSession | null =>
  sessions.filter((s) => s.race && s.date >= today && s.status === 'planned').sort((a, b) => a.date.localeCompare(b.date))[0] ?? null

/** Ritmo obiettivo di una gara («3:58 /km»), se ha un tempo obiettivo. */
export const goalPace = (s: WorkoutSession): string => (s.race?.goalSec ? `${fmtPace(s.race.goalSec / s.race.distanceKm)} /km` : '')

/** Confronto col tempo obiettivo: secondi di scarto (negativo = meglio dell'obiettivo). */
export const goalDelta = (r: RaceResult): number | null => (r.goalSec ? Math.round(r.timeSec - r.goalSec) : null)
