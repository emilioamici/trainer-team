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
        action={<button className="icon-btn" onClick={() => setIe(true)} aria-label={t('Importa / Esporta')}><ArrowUpDown size={18} /></button>} />
      <SourcePicker />

      <div className="mb-2">
        <div className="flex items-center gap-2">
          <button className="icon-btn" onClick={() => move(-1)} aria-label={t('Precedente')}><ChevronLeft size={18} /></button>
          {/* il periodo che si sta guardando; un tocco apre la scelta di settimana o mese */}
          <button data-tour="plan-view" className="btn btn-soft flex-1 capitalize" onClick={() => setPeriodOpen(true)} aria-haspopup="dialog" aria-label={`${view === 'week' ? t('Settimana') : t('Mese')}: ${view === 'week' ? fmtWeekRange(start) : fmtMonth(cursor)}. ${t('Scegli il periodo')}`}>
            <CalendarDays size={16} />{view === 'week' ? fmtWeekRange(start) : fmtMonth(cursor)}<ChevronDown size={16} className="text-muted" />
          </button>
          <button className="icon-btn" onClick={() => move(1)} aria-label={t('Successiva')}><ChevronRight size={18} /></button>
        </div>
      </div>

      {view === 'week' ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 px-1">
            <p className="text-sm font-bold">{doneCount}<span className="font-semibold text-muted"> / {weekSessions.length} {t('completati')}</span></p>
            {canEdit && <button data-tour="plan-copy" className="btn btn-soft !min-h-8 !px-3 !py-1 !text-xs" onClick={copyPrev}><Copy size={14} />{t('Copia sett. precedente')}</button>}
          </div>
          <div className="card overflow-hidden">
            {days.map((d) => {
              const ss = db.sessions.filter((s) => s.date === d)
              const past = d < today
              const open = dayOpen[d] ?? !past
              const doneN = ss.filter((s) => s.status === 'done' || s.status === 'partial').length
              const allDone = ss.length > 0 && doneN === ss.length
              const tone = allDone ? 'bg-inc/15 text-inc' : past ? 'bg-exp/15 text-exp' : 'bg-warn/20 text-warn'
              const badge = ss.length === 1 ? (allDone ? t('Completato') : past ? t('Non completato') : t('Da fare')) : t('{c}/{n} completati', { c: doneN, n: ss.length })
              const label = <>{fmtDay(d)}{d === today && ` · ${t('oggi')}`}</>
              return (
                <section key={d} className="border-t border-line/70 first:border-t-0">
                  <div className={`flex items-center justify-between gap-2 px-3 py-1 ${d === today ? 'bg-brand/10' : 'bg-bg/70'}`}>
                    {ss.length ? (
                      <button type="button" className={`flex min-h-8 min-w-0 flex-1 items-center gap-1 text-left text-xs font-bold capitalize ${d === today ? 'text-brand' : ''}`} aria-expanded={open}
                        onClick={() => setDayOpen((o) => ({ ...o, [d]: !open }))} aria-label={`${open ? t('Comprimi') : t('Espandi')}: ${fmtDay(d)}`}>
                        <ChevronDown size={14} className={`shrink-0 text-muted transition-transform ${open ? '' : '-rotate-90'}`} />
                        <span className="truncate">{label}</span>
                      </button>
                    ) : (
                      <h3 className={`min-w-0 flex-1 truncate py-1 pl-[18px] text-xs font-bold capitalize ${d === today ? 'text-brand' : ''}`}>
                        {label}<span className="ml-2 font-medium normal-case text-muted">{t('Riposo')}</span>
                      </h3>
                    )}
                    {ss.some((x) => x.feedback?.strava || x.feedback?.phases && Object.values(x.feedback.phases).some((p) => p?.strava)) && <StravaBadge label={false} />}
                    {ss.length > 0 && <Badge className={`shrink-0 !text-[11px] ${tone}`}>{badge}</Badge>}
                    {!ss.length && d <= today && sheets.stravaImport && <button className="icon-btn !min-h-7 !min-w-7 !p-1" data-testid="strava-import-day" onClick={() => sheets.openStravaImport(d)} aria-label={`${t('Importa da Strava')}: ${fmtDay(d)}`}><StravaLogo className="h-3.5" /></button>}
                    {(canEdit || canLog) && <button className="icon-btn !min-h-7 !min-w-7 !p-1" onClick={() => sheets.openNew(d)} aria-label={canEdit ? t('Aggiungi allenamento o obiettivo') : t('Aggiungi obiettivo')}><Plus size={15} /></button>}
                  </div>
                  {open && ss.length > 0 && <div className="divide-y divide-line/60">{ss.map((s) => <WorkoutRow key={s.id} flat hideStatus={ss.length === 1} s={s} onClick={() => sheets.openDetail(s)} />)}</div>}
                </section>
              )
            })}
          </div>
          {!weekSessions.length && <EmptyState icon={CalendarDays} title={t('Settimana libera')} text={canEdit ? t('Aggiungi un allenamento o importa un piano JSON.') : t('Il tuo coach non ha ancora programmato questa settimana.')} />}
        </div>
      ) : (
        <div className="card p-3">
          <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-semibold uppercase text-muted">
            {weekDays(weekStart(today)).map((d) => <span key={d}>{fmtDay(d, { weekday: 'short' })}</span>)}
          </div>
          <m.div key={monthStart(cursor)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-7 gap-1">
            {monthGrid(cursor).map((d) => {
              const ss = db.sessions.filter((s) => s.date === d)
              const inMonth = d.slice(0, 7) === cursor.slice(0, 7)
              return (
                <button key={d} onClick={() => { setCursor(d); setView('week') }} aria-label={fmtDay(d)}
                  className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-2xl text-sm font-semibold transition-transform active:scale-90 ${d === today ? 'bg-brand/10 text-brand' : inMonth ? '' : 'text-muted/60'}`}>
                  {Number(d.slice(8))}
                  <span className="flex h-2 gap-0.5">{ss.slice(0, 3).map((s) => <span key={s.id} className={`h-1.5 w-1.5 rounded-full ${DISCIPLINES[s.discipline].dot}`} />)}</span>
                </button>
              )
            })}
          </m.div>
        </div>
      )}

      {(canEdit || canLog) && (
        <Fixed><m.button data-tour="plan-add" whileTap={{ scale: 0.9 }} onClick={() => sheets.openNew(cursor.slice(0, 7) === today.slice(0, 7) && view === 'month' ? today : view === 'week' ? (weekDays(start).includes(today) ? today : start) : cursor)}
          className="fixed right-5 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-brand text-onbrand md:right-10" style={{ bottom: 'calc(5.75rem + env(safe-area-inset-bottom))', boxShadow: 'inset 0 1px 0 rgb(255 255 255 / 0.35), 0 8px 20px -8px rgb(var(--brand) / 0.7)' }} aria-label={t('Nuovo allenamento')}>
          <Plus size={26} />
        </m.button></Fixed>
      )}
      <PeriodSheet open={periodOpen} view={view} cursor={cursor} today={today} onPick={(v, d) => { setView(v); setCursor(d) }} onClose={() => setPeriodOpen(false)} />
      <ImportExportSheet open={ie} onClose={() => setIe(false)} src={src} db={db} week={start} canEdit={canEdit} />
      {sheets.node}
    </div>
  )
}
