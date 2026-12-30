import { useState } from 'react'
import { ArrowUpDown, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Copy, Plus } from 'lucide-react'
import { m } from 'framer-motion'
import { t } from '../i18n'
import { SourcePicker, useActive } from '../components/common'
import { ImportExportSheet } from '../components/ImportExport'
import { StravaBadge, StravaLogo } from '../components/StravaBadge'
import { WorkoutRow } from '../components/Workout'
import { useWorkoutSheets } from '../components/WorkoutSheets'
import { PeriodSheet } from '../components/PeriodSheet'
import { Mascot } from '../components/Mascot'
import { Badge, EmptyState, Fixed, PageHeader } from '../components/ui'
import { DISCIPLINES } from '../lib/disciplines'
import { addDays, addMonths, fmtDay, fmtMonth, fmtWeekRange, monthGrid, monthStart, todayISO, weekDays, weekStart } from '../lib/dates'
import { duplicateSession, upsertSession } from '../lib/db'

export default function Plan({ initialDate }: { initialDate: string | null }) {
  const { e, src, db, canEdit, canLog } = useActive()
  const sheets = useWorkoutSheets(src, db, canEdit, canLog)
  const today = todayISO()
  const [view, setView] = useState<'week' | 'month'>('week')
  const [cursor, setCursor] = useState(initialDate ?? today)
  const [ie, setIe] = useState(false)
  const [periodOpen, setPeriodOpen] = useState(false)
  // giorni aperti/chiusi a mano: di base quelli passati sono chiusi
  const [dayOpen, setDayOpen] = useState<Record<string, boolean>>({})
  if (!src || !db) return <PageHeader title={t('Piano')} />

  const start = weekStart(cursor)
  const days = weekDays(start)
  const weekSessions = db.sessions.filter((s) => s.date >= start && s.date <= addDays(start, 6))
  const doneCount = weekSessions.filter((s) => s.status === 'done' || s.status === 'partial').length

  const move = (dir: -1 | 1) => setCursor(view === 'week' ? addDays(cursor, 7 * dir) : addMonths(cursor, dir))
  const copyPrev = () => {
    const prev = db.sessions.filter((s) => s.date >= addDays(start, -7) && s.date <= addDays(start, -1))
    if (!prev.length) { e.notify(t('La settimana precedente è vuota'), 'info'); return }
    e.mutate(src.id, (d) => prev.reduce((acc, s) => upsertSession(acc, duplicateSession(s, addDays(s.date, 7)), e.by()), d))
    e.announce(src.id, { type: 'plan' })
    e.notify(t('Copiate {n} sessioni dalla settimana precedente', { n: prev.length }))
  }

  return (
    <div>
      <PageHeader title={t('Piano')} sub={view === 'week' ? fmtWeekRange(start) : fmtMonth(cursor)}
        action={<div className="flex items-center gap-2"><Mascot who="coach" kind="bust" className="h-10 w-10 shrink-0" /><button className="icon-btn" onClick={() => setIe(true)} aria-label={t('Importa / Esporta')}><ArrowUpDown size={18} /></button></div>} />
      <SourcePicker />

      <div className="mb-3">
        <div className="flex items-center gap-2">
          <button type="button" className="icon-btn" onClick={() => move(-1)} aria-label={t('Precedente')}><ChevronLeft size={20} /></button>
          <button type="button" data-tour="plan-view" className="btn btn-tonal flex-1 capitalize" onClick={() => setPeriodOpen(true)} aria-haspopup="dialog" aria-label={`${view === 'week' ? t('Settimana') : t('Mese')}: ${view === 'week' ? fmtWeekRange(start) : fmtMonth(cursor)}. ${t('Scegli il periodo')}`}>
            <CalendarDays size={18} />{view === 'week' ? fmtWeekRange(start) : fmtMonth(cursor)}<ChevronDown size={18} className="text-on-surface-variant" />
          </button>
          <button type="button" className="icon-btn" onClick={() => move(1)} aria-label={t('Successiva')}><ChevronRight size={20} /></button>
        </div>
      </div>

      {view === 'week' ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <p className="text-title-small text-on-surface">{doneCount}<span className="font-normal text-on-surface-variant"> / {weekSessions.length} {t('completati')}</span></p>
            {canEdit && <button type="button" data-tour="plan-copy" className="btn btn-tonal !h-8 !px-3 !text-label-medium" onClick={copyPrev}><Copy size={14} />{t('Copia sett. precedente')}</button>}
          </div>
          <div className="card overflow-hidden">
            {days.map((d) => {
              const ss = db.sessions.filter((s) => s.date === d)
              const past = d < today
              const open = dayOpen[d] ?? !past
              const doneN = ss.filter((s) => s.status === 'done' || s.status === 'partial').length
              const allDone = ss.length > 0 && doneN === ss.length
              const tone = allDone ? 'bg-success-container text-on-success-container' : past ? 'bg-error-container text-on-error-container' : 'bg-warning-container text-on-warning-container'
              const badge = ss.length === 1 ? (allDone ? t('Completato') : past ? t('Non completato') : t('Da fare')) : t('{c}/{n} completati', { c: doneN, n: ss.length })
              const label = <>{fmtDay(d)}{d === today && ` · ${t('oggi')}`}</>
              return (
                <section key={d} className="border-t border-outline-variant first:border-t-0">
                  <div className={`flex items-center justify-between gap-2 px-3 py-1.5 ${d === today ? 'bg-secondary-container' : 'bg-surface-container-high'}`}>
                    {ss.length ? (
                      <button type="button" className={`flex min-h-8 min-w-0 flex-1 items-center gap-1.5 text-left text-label-large capitalize ${d === today ? 'text-on-secondary-container' : 'text-on-surface'}`} aria-expanded={open}
                        onClick={() => setDayOpen((o) => ({ ...o, [d]: !open }))} aria-label={`${open ? t('Comprimi') : t('Espandi')}: ${fmtDay(d)}`}>
                        <ChevronDown size={16} className={`shrink-0 text-on-surface-variant transition-transform ${open ? '' : '-rotate-90'}`} />
                        <span className="truncate">{label}</span>
                      </button>
                    ) : (
                      <h3 className={`min-w-0 flex-1 truncate py-1 pl-[22px] text-label-large capitalize ${d === today ? 'text-on-secondary-container' : 'text-on-surface'}`}>
                        {label}<span className="ml-2 font-normal normal-case text-on-surface-variant">{t('Riposo')}</span>
                      </h3>
                    )}
                    {ss.some((x) => x.feedback?.strava || x.feedback?.phases && Object.values(x.feedback.phases).some((p) => p?.strava)) && <StravaBadge label={false} />}
                    {ss.length > 0 && <Badge className={`shrink-0 ${tone}`}>{badge}</Badge>}
                    {!ss.length && d <= today && sheets.stravaImport && <button type="button" className="icon-btn !h-8 !w-8" data-testid="strava-import-day" onClick={() => sheets.openStravaImport(d)} aria-label={`${t('Importa da Strava')}: ${fmtDay(d)}`}><StravaLogo className="h-3.5" /></button>}
                    {(canEdit || canLog) && <button type="button" className="icon-btn !h-8 !w-8" onClick={() => sheets.openNew(d)} aria-label={canEdit ? t('Aggiungi allenamento o obiettivo') : t('Aggiungi obiettivo')}><Plus size={18} /></button>}
                  </div>
                  {open && ss.length > 0 && <div className="divide-y divide-outline-variant">{ss.map((s) => <WorkoutRow key={s.id} flat hideStatus={ss.length === 1} s={s} onClick={() => sheets.openDetail(s)} />)}</div>}
                </section>
              )
            })}
          </div>
          {!weekSessions.length && <EmptyState icon={CalendarDays} title={t('Settimana libera')} text={canEdit ? t('Aggiungi un allenamento o importa un piano JSON.') : t('Il tuo coach non ha ancora programmato questa settimana.')} />}
        </div>
      ) : (
        <div className="card p-4">
          <div className="mb-1.5 grid grid-cols-7 text-center text-label-small uppercase text-on-surface-variant">
            {weekDays(weekStart(today)).map((d) => <span key={d}>{fmtDay(d, { weekday: 'short' })}</span>)}
          </div>
          <m.div key={monthStart(cursor)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-7 gap-1">
            {monthGrid(cursor).map((d) => {
              const ss = db.sessions.filter((s) => s.date === d)
              const inMonth = d.slice(0, 7) === cursor.slice(0, 7)
              return (
                <button key={d} type="button" onClick={() => { setCursor(d); setView('week') }} aria-label={fmtDay(d)}
                  className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-md text-label-large ${d === today ? 'bg-primary text-on-primary' : inMonth ? 'text-on-surface' : 'text-on-surface-variant/50'}`}>
                  {Number(d.slice(8))}
                  <span className="flex h-2 gap-0.5">{ss.slice(0, 3).map((s) => <span key={s.id} className={`h-1.5 w-1.5 rounded-full ${d === today ? 'bg-on-primary' : DISCIPLINES[s.discipline].dot}`} />)}</span>
                </button>
              )
            })}
          </m.div>
        </div>
      )}

      {(canEdit || canLog) && (
        <Fixed><button type="button" data-tour="plan-add" onClick={() => sheets.openNew(cursor.slice(0, 7) === today.slice(0, 7) && view === 'month' ? today : view === 'week' ? (weekDays(start).includes(today) ? today : start) : cursor)}
          className="fab fixed right-4 z-30 w-14 md:right-8" style={{ bottom: 'calc(6rem + env(safe-area-inset-bottom))' }} aria-label={t('Nuovo allenamento')}>
          <Plus size={24} />
        </button></Fixed>
      )}
      <PeriodSheet open={periodOpen} view={view} cursor={cursor} today={today} onPick={(v, d) => { setView(v); setCursor(d) }} onClose={() => setPeriodOpen(false)} />
      <ImportExportSheet open={ie} onClose={() => setIe(false)} src={src} db={db} week={start} canEdit={canEdit} />
      {sheets.node}
    </div>
  )
}
