import { t, locale } from '../i18n'
import type { TrainingPlanDatabase } from '../types'
import { addMonths, fmtDay, monthStart } from './dates'

/** Una lezione conta se è svolta (completata o parziale): le pianificate, le saltate e quelle future non si fatturano. */
export interface MonthRecap { month: string; dates: string[]; lessons: number; rate?: number; total?: number }

export const monthRecap = (db: TrainingPlanDatabase, month: string, rate?: number): MonthRecap => {
  const m = monthStart(month).slice(0, 7)
  const dates = db.sessions.filter((s) => s.date.startsWith(m) && (s.status === 'done' || s.status === 'partial')).map((s) => s.date).sort()
  return { month: m + '-01', dates, lessons: dates.length, ...(rate !== undefined ? { rate, total: Math.round(dates.length * rate * 100) / 100 } : {}) }
}

export const fmtMoney = (n: number) => new Intl.NumberFormat(locale(), { style: 'currency', currency: 'EUR' }).format(n)

/** Messaggio da mandare all'atleta (WhatsApp, SMS, email): lezioni del mese, totale e scadenza (entro il 10 del mese dopo). */
export const recapText = (name: string, r: MonthRecap, coachName?: string): string => {
  const month = fmtDay(r.month, { month: 'long', year: 'numeric' })
  const due = fmtDay(addMonths(r.month, 1).slice(0, 8) + '10', { day: 'numeric', month: 'long' })
  const lines = [t('Riepilogo di {month} · {name}', { month, name })]
  if (r.lessons === 0) lines.push(t('Nessuna lezione nel mese.'))
  else {
    lines.push((r.lessons === 1 ? t('1 lezione') : t('{n} lezioni', { n: r.lessons })) + ':')
    lines.push(r.dates.map((d) => fmtDay(d, { day: 'numeric', month: 'short' })).join(', '))
    if (r.total !== undefined && r.rate !== undefined) {
      lines.push('', `${r.lessons} × ${fmtMoney(r.rate)} = ${fmtMoney(r.total)}`)
      lines.push(t('Pagamento entro il {date}.', { date: due }))
    }
  }
  if (coachName?.trim()) lines.push('', `— ${coachName.trim()}`)
  return lines.join('\n')
}
