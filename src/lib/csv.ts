import type { TrainingPlanDatabase, WorkoutBlock, WorkoutSession } from '../types'
import { weekStart } from './dates'

/** I blocchi di una seduta scritti come li scrive il coach: «4 km Fondo + 6×1000 m @3'45'' rec 2' + …». */
export const blocksToText = (blocks: WorkoutBlock[]): string =>
  blocks
    .map((b) => {
      const parts: string[] = []
      if (b.sets && b.distance) parts.push(`${b.sets}x${b.distance.replace(/\s+/g, '')}`)
      else if (b.distance) parts.push(`${b.distance} ${b.title}`.trim())
      else if (b.duration) parts.push(`${b.duration} ${b.title}`.trim())
      else parts.push(b.sets ? `${b.sets}x ${b.title}` : b.title)
      if (b.pace) parts.push(`@${b.pace}`)
      if (b.rest) parts.push(`rec ${b.rest}`)
      return parts.join(' ')
    })
    .join(' + ')

const esc = (v: string | number | undefined) => {
  const s = v === undefined ? '' : String(v)
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

const DAYS = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom']

/** CSV per Excel (separatore «;», con BOM): una riga per seduta, come il foglio del coach. */
export const planToCsv = (db: TrainingPlanDatabase, sessions: WorkoutSession[] = db.sessions): string => {
  const sorted = [...sessions].sort((a, b) => a.date.localeCompare(b.date))
  const first = sorted[0] ? weekStart(sorted[0].date) : ''
  const head = ['Settimana', 'Data', 'Giorno', 'Allenamento', 'Stato', 'Durata (min)', 'Km', 'Passo', 'Dislivello (m)', 'RPE', 'Sensazioni']
  const rows = sorted.map((s) => {
    const wk = first ? Math.floor((Date.parse(weekStart(s.date)) - Date.parse(first)) / (7 * 86_400_000)) + 1 : ''
    const dow = (new Date(`${s.date}T00:00:00Z`).getUTCDay() + 6) % 7
    const f = s.feedback
    return [wk, s.date, DAYS[dow], blocksToText(s.blocks) || s.title, s.status, f?.durationMin, f?.distanceKm, f?.avgPace, f?.elevGain, f?.rpe, f?.comment]
  })
  return '﻿' + [head, ...rows].map((r) => r.map(esc).join(';')).join('\r\n') + '\r\n'
}
