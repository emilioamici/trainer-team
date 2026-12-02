import { useState } from 'react'
import { ArrowUpDown, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Copy, Plus } from 'lucide-react'
import { m } from 'framer-motion'
import { t } from '../i18n'
import { SourcePicker, useActive } from '../components/common'
import { ImportExportSheet } from '../components/ImportExport'
import { WorkoutRow } from '../components/Workout'
import { useWorkoutSheets } from '../components/WorkoutSheets'
import { EmptyState, Fixed, PageHeader } from '../components/ui'
import { DISCIPLINES } from '../lib/disciplines'
import { addDays, addMonths, fmtDay, fmtMonth, fmtWeekRange, monthGrid, monthStart, todayISO, weekDays, weekStart } from '../lib/dates'
import { blankSession, duplicateSession, shiftSession, upsertSession } from '../lib/db'
import { uid } from '../lib/ids'
import { RacesPanel } from '../components/Races'
import { PeriodPicker, type PlanView } from '../components/PeriodPicker'
import { kmTotals, plannedTotalKm } from '../lib/loadStats'
import { parseWorkoutText } from '../lib/workoutText'

export default function Plan({ initialDate }: { initialDate: string | null }) {
  const { e, src, db, canEdit, canLog } = useActive()
  const sheets = useWorkoutSheets(src, db, canEdit, canLog)
  const today = todayISO()
  const [view, setView] = useState<PlanView>('week')
  const [picker, setPicker] = useState(false)
  const [cursor, setCursor] = useState(initialDate ?? today)
  const [ie, setIe] = useState(false)
  const [quick, setQuick] = useState<Record<string, string>>({})
  if (!src || !db) return <PageHeader title={t('Piano')} />

  const start = weekStart(cursor)
  const days = weekDays(start)
  const weekSessions = db.sessions.filter((s) => s.date >= start && s.date <= addDays(start, 6))
  const doneCount = weekSessions.filter((s) => s.status === 'done' || s.status === 'partial').length

  const addQuick = (d: string) => {
    const w = parseWorkoutText(quick[d] ?? '')
    if (!w.title) return
    setQuick((q) => ({ ...q, [d]: '' }))
    if (w.rest) { e.notify(t('Riposo: nessun allenamento da creare'), 'info'); return }
    const base = blankSession(d, src.kind === 'linked' ? 'athlete' : e.role)
    const sess = { ...base, title: w.title, discipline: w.discipline, blocks: w.blocks.map((b) => ({ ...b, id: uid('b-') })), ...(w.race ? { race: w.race } : {}) }
    e.mutate(src.id, (db0) => upsertSession(db0, sess, e.by()))
    e.announce(src.id, { type: 'plan', title: sess.title })
  }
  const shift = (id: string, days: number) => { e.mutate(src.id, (db0) => shiftSession(db0, id, days, e.by())); e.announce(src.id, { type: 'plan' }) }

  const monthSessions = db.sessions.filter((s) => s.date.slice(0, 7) === cursor.slice(0, 7))
  const yearSessions = db.sessions.filter((s) => s.date.slice(0, 4) === cursor.slice(0, 4))
  const KmLine = ({ list }: { list: typeof db.sessions }) => {
    const k = kmTotals(list)
    const planned = plannedTotalKm(list)
    if (!k.tot && !planned) return null
    return (
      <div className="card flex flex-wrap items-center gap-x-3 gap-y-0.5 p-2.5 text-xs" data-testid="km-line">
        <span className="label !mb-0">{t('Km')}</span>
        <span><b>Q</b> {k.Q}</span><span><b>F</b> {k.F}</span><span><b>M</b> {k.M}</span><span><b>D+</b> {k.D} m</span>
        <span className="font-bold">{t('Totale')} {k.tot}{planned ? ` / ${planned} ${t('previsti')}` : ''}</span>
      </div>
    )
  }

  const move = (dir: -1 | 1) => setCursor(view === 'week' ? addDays(cursor, 7 * dir) : addMonths(cursor, view === 'year' ? 12 * dir : dir))
  const label = view === 'week' ? fmtWeekRange(start) : view === 'month' ? fmtMonth(cursor) : cursor.slice(0, 4)
  const copyPrev = () => {
    const prev = db.sessions.filter((s) => s.date >= addDays(start, -7) && s.date <= addDays(start, -1))
    if (!prev.length) { e.notify(t('La settimana precedente è vuota'), 'info'); return }
    e.mutate(src.id, (d) => prev.reduce((acc, s) => upsertSession(acc, duplicateSession(s, addDays(s.date, 7)), e.by()), d))
    e.announce(src.id, { type: 'plan' })
    e.notify(t('Copiate {n} sessioni dalla settimana precedente', { n: prev.length }))
  }

  return (
    <div>
      <PageHeader title={t('Piano')}
        action={<button className="icon-btn" onClick={() => setIe(true)} aria-label={t('Importa / Esporta')}><ArrowUpDown size={18} /></button>} />
      <SourcePicker />
      <div className="mb-2"><RacesPanel sessions={db.sessions} today={today} onOpen={(x) => sheets.openDetail(x)} /></div>

      <div className="relative mb-3" data-tour="plan-view">
        <div className="flex items-center gap-2">
          <button className="icon-btn" onClick={() => move(-1)} aria-label={t('Precedente')}><ChevronLeft size={18} /></button>
          <button
            type="button"
            data-testid="plan-range"
            aria-expanded={picker}
            aria-haspopup="dialog"
            className="flex min-w-0 flex-1 items-center justify-center gap-1 rounded-lg border border-line bg-surface py-1.5 text-sm font-bold capitalize"
            onClick={() => setPicker((o) => !o)}
          >
            <span className="truncate">{label}</span><ChevronDown size={15} className="shrink-0 text-muted" />
          </button>
          <button className="icon-btn" onClick={() => move(1)} aria-label={t('Successiva')}><ChevronRight size={18} /></button>
        </div>
        {picker && <PeriodPicker view={view} cursor={cursor} today={today} onPick={(v, c) => { setView(v); setCursor(c); setPicker(false) }} onClose={() => setPicker(false)} />}
      </div>

      {view === 'week' ? (
        <div className="space-y-2">
          <>
            <div className="card flex items-center justify-between p-2.5">
              <div>
                <p className="label !mb-0">{t('Settimana')}</p>
                <p className="text-lg font-extrabold">{doneCount}<span className="text-base font-semibold text-muted"> / {weekSessions.length} {t('completati')}</span></p>
              </div>
              {canEdit && <button data-tour="plan-copy" className="btn btn-soft" onClick={copyPrev}><Copy size={16} />{t('Copia sett. precedente')}</button>}
            </div>
          </>
          <KmLine list={weekSessions} />
          {days.map((d) => {
            const ss = db.sessions.filter((s) => s.date === d)
            return (
              <section key={d}>
                <div className="mb-1.5 flex items-center justify-between px-1">
                  <h3 className={`text-sm font-bold capitalize ${d === today ? 'text-brand' : ''}`}>{fmtDay(d)}{d === today && ` · ${t('oggi')}`}</h3>
                  {canEdit && <button className="icon-btn !min-h-8 !min-w-8 !p-1.5" onClick={() => sheets.openNew(d)} aria-label={t('Aggiungi allenamento')}><Plus size={16} /></button>}
                </div>
                {ss.length ? <div className="space-y-2">{ss.map((s) => (
                  <div key={s.id} className="flex items-stretch gap-1">
                    <div className="min-w-0 flex-1"><WorkoutRow s={s} onClick={() => sheets.openDetail(s)} /></div>
                    {canEdit && (
                      <div className="flex flex-col justify-center">
                        <button className="icon-btn !min-h-7 !min-w-7 !p-1" aria-label={t('Sposta al giorno prima')} onClick={() => shift(s.id, -1)}><ChevronUp size={16} /></button>
                        <button className="icon-btn !min-h-7 !min-w-7 !p-1" aria-label={t('Sposta al giorno dopo')} onClick={() => shift(s.id, 1)}><ChevronDown size={16} /></button>
                      </div>
                    )}
                  </div>
                ))}</div>
                  : <p className="px-1 text-xs text-muted">{t('Riposo')}</p>}
                {canEdit && (
                  <input
                    className="input mt-1.5 !py-1 text-xs"
                    value={quick[d] ?? ''}
                    aria-label={`${t('Scrivi allenamento')} ${fmtDay(d)}`}
                    placeholder={t("Scrivi: 4 km fondo + 6x1000 @3'45'' + 2 km scarico")}
                    onChange={(ev) => setQuick((q) => ({ ...q, [d]: ev.target.value }))}
                    onKeyDown={(ev) => { if (ev.key === 'Enter') { ev.preventDefault(); addQuick(d) } }}
                  />
                )}
              </section>
            )
          })}
          {!weekSessions.length && <EmptyState icon={CalendarDays} title={t('Settimana libera')} text={canEdit ? t('Aggiungi un allenamento o importa un piano JSON.') : t('Il tuo coach non ha ancora programmato questa settimana.')} />}
        </div>
      ) : view === 'year' ? (
        <div className="space-y-2" data-testid="year-view">
          <KmLine list={yearSessions} />
          <div className="grid grid-cols-2 gap-2">
            {Array.from({ length: 12 }, (_, i) => `${cursor.slice(0, 4)}-${String(i + 1).padStart(2, '0')}-01`).map((m) => {
              const list = db.sessions.filter((x) => x.date.slice(0, 7) === m.slice(0, 7))
              const done = list.filter((x) => x.status === 'done' || x.status === 'partial').length
              const km = kmTotals(list).tot
              return (
                <button key={m} type="button" aria-label={fmtDay(m, { month: 'long', year: 'numeric' })} onClick={() => { setCursor(m); setView('month') }}
                  className={`card p-2.5 text-left active:scale-[0.98] ${m.slice(0, 7) === today.slice(0, 7) ? 'border-brand' : ''}`}>
                  <span className="block text-sm font-bold capitalize">{fmtDay(m, { month: 'long' })}</span>
                  <span className="block text-xs text-muted">{done}/{list.length} {t('completati')}</span>
                  <span className="block text-xs font-semibold">{km ? `${km} km` : ' '}</span>
                </button>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-2">
        <KmLine list={monthSessions} />
        <div className="card p-2.5">
          <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-semibold uppercase text-muted">
            {weekDays(weekStart(today)).map((d) => <span key={d}>{fmtDay(d, { weekday: 'short' })}</span>)}
          </div>
          <m.div key={monthStart(cursor)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-7 gap-1">
            {monthGrid(cursor).map((d) => {
              const ss = db.sessions.filter((s) => s.date === d)
              const inMonth = d.slice(0, 7) === cursor.slice(0, 7)
              return (
                <button key={d} onClick={() => { setCursor(d); setView('week') }} aria-label={fmtDay(d)}
                  className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-lg text-sm font-semibold transition-transform active:scale-90 ${d === today ? 'bg-brand/10 text-brand' : inMonth ? '' : 'text-muted/60'}`}>
                  {Number(d.slice(8))}
                  <span className="flex h-2 gap-0.5">{ss.slice(0, 3).map((s) => <span key={s.id} className={`h-1.5 w-1.5 rounded-full ${DISCIPLINES[s.discipline].dot}`} />)}</span>
                </button>
              )
            })}
          </m.div>
        </div>
        </div>
      )}

      {canEdit && (
        <Fixed><m.button data-tour="plan-add" whileTap={{ scale: 0.9 }} onClick={() => sheets.openNew(cursor.slice(0, 7) === today.slice(0, 7) && view === 'month' ? today : view === 'week' ? (weekDays(start).includes(today) ? today : start) : cursor)}
          className="fixed right-5 z-30 flex h-14 w-14 items-center justify-center rounded-lg bg-brand text-onbrand md:right-10" style={{ bottom: 'calc(5rem + env(safe-area-inset-bottom))' }} aria-label={t('Nuovo allenamento')}>
          <Plus size={26} />
        </m.button></Fixed>
      )}
      <ImportExportSheet open={ie} onClose={() => setIe(false)} src={src} db={db} week={start} canEdit={canEdit} />
      {sheets.node}
    </div>
  )
}
