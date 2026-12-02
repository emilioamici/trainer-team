import { Flag, Trophy } from 'lucide-react'
import { t } from '../i18n'
import { fmtPace } from '../lib/activityFile'
import { fmtDay } from '../lib/dates'
import { daysUntil, fmtDuration, goalDelta, goalPace, nextRace, personalBests, raceResults } from '../lib/races'
import type { WorkoutSession } from '../types'
import { Fold } from './ui'

const inDays = (n: number) => (n === 0 ? t('oggi') : n === 1 ? t('domani') : t('tra {n} giorni', { n }))

/** Riquadro «Prossima gara»: nome, data, conto alla rovescia, distanza e obiettivo. */
export function NextRaceCard({ sessions, today, onOpen }: { sessions: WorkoutSession[]; today: string; onOpen?: (s: WorkoutSession) => void }) {
  const r = nextRace(sessions, today)
  if (!r) return null
  const n = daysUntil(r.date, today)
  return (
    <button type="button" className="card flex w-full items-center gap-2.5 p-2.5 text-left" data-testid="next-race" onClick={() => onOpen?.(r)}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand"><Flag size={18} /></span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">{r.title}</span>
        <span className="block truncate text-xs text-muted">
          {fmtDay(r.date)} · {r.race!.distanceKm} km{r.race!.goalSec ? ` · ${t('Obiettivo')} ${fmtDuration(r.race!.goalSec)} (${goalPace(r)})` : ''}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-xl font-extrabold leading-none text-brand">{n}</span>
        <span className="block text-[11px] font-semibold text-muted">{n === 1 ? t('giorno') : t('giorni')}</span>
      </span>
    </button>
  )
}

/** Gare e primati personali: prossime gare, primati per distanza e risultati. */
export function RacesPanel({ sessions, today, onOpen }: { sessions: WorkoutSession[]; today: string; onOpen?: (s: WorkoutSession) => void }) {
  const results = raceResults(sessions)
  const pbs = personalBests(results)
  const upcoming = sessions.filter((s) => s.race && s.date >= today && s.status === 'planned').sort((a, b) => a.date.localeCompare(b.date))
  if (!results.length && !upcoming.length) return null
  return (
    <Fold
      id="races"
      icon={<Trophy size={18} />}
      title={t('Gare e primati')}
      summary={upcoming[0] ? `${upcoming[0].title} ${inDays(daysUntil(upcoming[0].date, today))}` : `${results.length} ${t('gare corse')}`}
    >
      <div className="space-y-2" data-testid="races-panel">
        {upcoming.length > 0 && (
          <div>
            <p className="label">{t('In programma')}</p>
            <ul className="space-y-1">
              {upcoming.map((s) => (
                <li key={s.id}>
                  <button type="button" className="flex w-full items-center justify-between gap-2 rounded-md bg-bg p-2 text-left text-sm" onClick={() => onOpen?.(s)}>
                    <span className="min-w-0 truncate font-semibold">{s.title} <span className="font-normal text-muted">· {s.race!.distanceKm} km</span></span>
                    <span className="shrink-0 text-xs text-muted">{fmtDay(s.date)} · {inDays(daysUntil(s.date, today))}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {pbs.length > 0 && (
          <div>
            <p className="label">{t('Primati personali')}</p>
            <table className="w-full text-sm" data-testid="pb-table">
              <tbody>
                {pbs.map((r) => (
                  <tr key={r.label} className="border-t border-line/60">
                    <td className="py-1 font-semibold">{r.label}</td>
                    <td className="font-extrabold text-brand">{fmtDuration(r.timeSec)}</td>
                    <td className="text-xs text-muted">{fmtPace(r.paceSec)} /km</td>
                    <td className="text-right text-xs text-muted">{r.session.title} · {fmtDay(r.session.date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {results.length > 0 && (
          <div>
            <p className="label">{t('Risultati')}</p>
            <ul className="space-y-1">
              {results.map((r) => {
                const gd = goalDelta(r)
                const pb = pbs.some((p) => p.session.id === r.session.id)
                return (
                  <li key={r.session.id}>
                    <button type="button" className="flex w-full items-center justify-between gap-2 rounded-md bg-bg p-2 text-left text-sm" onClick={() => onOpen?.(r.session)}>
                      <span className="min-w-0 truncate"><span className="font-semibold">{r.session.title}</span> <span className="text-xs text-muted">· {r.label}{pb ? ` · ${t('primato')}` : ''}</span></span>
                      <span className="shrink-0 text-xs"><b>{fmtDuration(r.timeSec)}</b>{gd !== null && <span className={gd <= 0 ? ' text-inc' : ' text-warn'}> ({gd <= 0 ? '−' : '+'}{fmtDuration(Math.abs(gd))})</span>}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </div>
    </Fold>
  )
}
