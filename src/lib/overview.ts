import type { TrainingPlanDatabase, WorkoutSession } from '../types'
import { addDays, weekStart } from './dates'
import { kmTotals, plannedTotalKm } from './loadStats'
import { daysUntil, nextRace } from './races'

export interface PainTrend { zone: string; level: number; prev?: number; date: string; trend: 'up' | 'down' | 'same' | 'new' }
export interface Flag { kind: 'pain' | 'rpe' | 'missing' | 'note'; text: string }
export interface AthleteOverview {
  today: 'done' | 'partial' | 'skipped' | 'planned' | 'none'
  todayTitle?: string
  /** sedute passate (ultimi 14 giorni) senza risultato registrato */
  missing: number
  lastLogDate?: string
  weekSessions: number
  weekDone: number
  weekPlannedKm: number
  weekDoneKm: number
  flags: Flag[]
  pain: PainTrend[]
  /** prossima gara in programma */
  race?: { title: string; date: string; days: number; distanceKm: number }
  /** più alto = più attenzione (serve a ordinare la panoramica) */
  attention: number
}

const NOTE_RE = /dolor|fastidi|infortun|contratt|crampo|stirament|male\b|rotto|gonfi|distors/i

/** Fastidi per zona, dal più recente: livello attuale, precedente e andamento. */
export const painTrends = (sessions: WorkoutSession[]): PainTrend[] => {
  const byZone = new Map<string, { date: string; level: number }[]>()
  for (const s of sessions) {
    for (const p of s.feedback?.pain ?? []) {
      const k = p.zone.toLowerCase()
      byZone.set(k, [...(byZone.get(k) ?? []), { date: s.date, level: p.level }])
    }
  }
  const out: PainTrend[] = []
  for (const [zone, list] of byZone) {
    list.sort((a, b) => a.date.localeCompare(b.date))
    const last = list[list.length - 1]
    const prev = list.length > 1 ? list[list.length - 2].level : undefined
    out.push({ zone: zone.charAt(0).toUpperCase() + zone.slice(1), level: last.level, prev, date: last.date, trend: prev === undefined ? 'new' : last.level > prev ? 'up' : last.level < prev ? 'down' : 'same' })
  }
  return out.sort((a, b) => b.date.localeCompare(a.date))
}

export const athleteOverview = (db: TrainingPlanDatabase, today: string): AthleteOverview => {
  const all = db.sessions
  const todays = all.filter((s) => s.date === today)
  const done = todays.find((s) => s.status === 'done')
  const t = done ?? todays.find((s) => s.status === 'partial') ?? todays.find((s) => s.status === 'skipped') ?? todays[0]
  const mon = weekStart(today)
  const week = all.filter((s) => s.date >= mon && s.date <= addDays(mon, 6))
  const missing = all.filter((s) => s.date < today && s.date >= addDays(today, -14) && s.status === 'planned' && s.blocks.length > 0).length
  const logged = all.filter((s) => s.status !== 'planned' && s.feedback).sort((a, b) => b.date.localeCompare(a.date))
  const recent = logged.filter((s) => s.date >= addDays(today, -14))
  const pain = painTrends(recent).filter((p) => p.level > 0)
  const flags: Flag[] = []
  for (const p of pain) flags.push({ kind: 'pain', text: `${p.zone} ${p.level}/10` })
  const hard = logged.find((s) => s.date >= addDays(today, -7) && (s.feedback?.rpe ?? 0) >= 9)
  if (hard) flags.push({ kind: 'rpe', text: `RPE ${hard.feedback!.rpe} · ${hard.title}` })
  if (missing >= 2) flags.push({ kind: 'missing', text: `${missing}` })
  const noted = recent.find((s) => s.feedback?.comment && NOTE_RE.test(s.feedback.comment) && !(s.feedback.pain?.length))
  if (noted) flags.push({ kind: 'note', text: noted.title })
  const nr = nextRace(all, today)
  const attention = pain.reduce((a, p) => a + 2 + p.level, 0) + (hard ? 3 : 0) + missing * 2 + (noted ? 2 : 0)
  return {
    today: t ? t.status : 'none', todayTitle: t?.title, missing, lastLogDate: logged[0]?.date,
    weekSessions: week.length, weekDone: week.filter((s) => s.status === 'done' || s.status === 'partial').length,
    weekPlannedKm: plannedTotalKm(week), weekDoneKm: kmTotals(week).tot,
    flags, pain, attention,
    ...(nr ? { race: { title: nr.title, date: nr.date, days: daysUntil(nr.date, today), distanceKm: nr.race!.distanceKm } } : {}),
  }
}
