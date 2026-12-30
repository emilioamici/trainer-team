import { useState } from 'react'
import { CalendarOff, Check, ChevronDown, Download, Plus, Timer, UserCheck } from 'lucide-react'
import { t } from '../i18n'
import { SourcePicker, useActive } from '../components/common'
import { StravaBadge, StravaLogo } from '../components/StravaBadge'
import { BlockList, FeedbackSummary, RunTargetView, SheetChooser, fitLabels, saveFit } from '../components/Workout'
import { setChosenSheet } from '../lib/db'
import { useWorkoutSheets } from '../components/WorkoutSheets'
import { Mascot } from '../components/Mascot'
import { Badge, EmptyState, PageHeader } from '../components/ui'
import { fitFilesFor } from '../lib/fit'
import { DISCIPLINES, isFondo, isGoal, isRun, sheetOf, sheetSlotOf, STATUS_BADGE, STATUS_LABEL, timerBlocksOf } from '../lib/disciplines'
import { addDays, fmtDay, fmtLong, todayISO, weekDays, weekStart } from '../lib/dates'
import type { WorkoutSession } from '../types'

const CLOSED_KEY = 'trainer:today_closed'
const readClosed = (): string[] => { try { const v = JSON.parse(localStorage.getItem(CLOSED_KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [] } catch { return [] } }

export default function Today({ onGoPlan }: { onGoPlan: (date?: string) => void }) {
  const { e, src, db, canEdit, canLog, role } = useActive()
  const sheets = useWorkoutSheets(src, db, canEdit, canLog)
  const [closed, setClosed] = useState<string[]>(readClosed)
  const toggle = (id: string) => setClosed((c) => {
    const next = c.includes(id) ? c.filter((x) => x !== id) : [...c, id]
    try { localStorage.setItem(CLOSED_KEY, JSON.stringify(next)) } catch { /* ignora */ }
    return next
  })
  const today = todayISO()
  if (!src || !db) return <PageHeader title={t('Oggi')} />

  // l'atleta vede il nome del coach che gli ha assegnato il piano
  const coachName = role !== 'coach' && src.kind !== 'personal' ? db.athlete.coachName?.trim() || null : null
  const list = db.sessions.filter((s) => s.date === today)
  const upcoming = db.sessions.filter((s) => s.date > today && s.status === 'planned').sort((a, b) => a.date.localeCompare(b.date))[0]
  const week = weekDays(weekStart(today))
  const isCoachView = role === 'coach' && src.kind !== 'personal'

  const Card = ({ s }: { s: WorkoutSession }) => {
    const d = DISCIPLINES[s.discipline]
    const Icon = d.icon
    const open = !closed.includes(s.id)
    const body = (
      <article data-tour="today-card" className={`card p-4 ${open ? 'space-y-3' : 'space-y-1'}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Badge className={d.badge}><Icon size={12} />{t(d.label)}</Badge>
            <h2 className="mt-1.5 text-title-large font-semibold text-on-surface">{s.title || t('Senza titolo')}</h2>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {s.feedback && (s.feedback.strava || Object.values(s.feedback.phases ?? {}).some((p) => p?.strava)) && <StravaBadge label={false} />}
            {s.status !== 'planned' && <Badge className={STATUS_BADGE[s.status]}>{t(STATUS_LABEL[s.status])}</Badge>}
            <button type="button" className="icon-btn" onClick={() => toggle(s.id)} aria-expanded={open} aria-label={`${open ? t('Comprimi') : t('Espandi')}: ${s.title || t('Senza titolo')}`}>
              <ChevronDown size={20} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>
        {!open && s.blocks.length > 0 && <p className="text-body-small text-on-surface-variant">{s.blocks.length === 1 ? t('1 esercizio') : t('{n} esercizi', { n: s.blocks.length })}</p>}
        {open && <>
        {s.coachNotes && <p className="rounded-md bg-secondary-container px-3 py-2 text-body-medium text-on-secondary-container"><span className="font-semibold">{t('Note del coach')}: </span>{s.coachNotes}</p>}
        {(isFondo(s.discipline) || isGoal(s.discipline)) && <RunTargetView target={s.target} />}
        {isFondo(s.discipline) && fitFilesFor(s, fitLabels()).map((f) => <button key={f.fileName} type="button" className="btn btn-tonal !h-9 !px-3 !text-label-medium" onClick={() => saveFit(f)}><Download size={14} />{f.label}</button>)}
        {s.discipline === 'potenziamento' && !s.sheet && canLog && (db.strengthSheets?.length ?? 0) > 0 && <SheetChooser s={s} sheets={db.strengthSheets!} onChoose={(x, slot) => e.mutate(src.id, (d) => setChosenSheet(d, x.id, slot, e.by()))} />}
        {sheetSlotOf(s) && (
          <div className="card-outlined px-3 py-2.5" data-testid="sheet-ref">
            <p className="text-title-small text-on-surface">{t('Scheda {n}', { n: sheetSlotOf(s)! })}{sheetOf(s, db.strengthSheets) ? ` · ${sheetOf(s, db.strengthSheets)!.name}` : ''}</p>
            {sheetOf(s, db.strengthSheets) && <div className="mt-2"><BlockList blocks={sheetOf(s, db.strengthSheets)!.blocks} onTimer={canLog || canEdit ? (ids) => sheets.openTimer(s, ids) : undefined} /></div>}
          </div>
        )}
        <BlockList interval={s.discipline === 'corsa_intervalli'} blocks={s.blocks} fits={fitFilesFor(s, fitLabels())} onTimer={(canLog || canEdit) && !isRun(s.discipline) ? (ids) => sheets.openTimer(s, ids) : undefined} />
        <FeedbackSummary fb={s.feedback} status={s.status} sheets={db.strengthSheets} />
        <div className="flex flex-wrap gap-2">
          {(canLog || canEdit) && timerBlocksOf(s, db.strengthSheets).length > 0 && !isRun(s.discipline) && <button type="button" data-tour="today-timer" className="btn btn-tonal" aria-label={t('Avvia timer')} onClick={() => sheets.openTimer(s)}><Timer size={18} />{t('Timer')}</button>}
          {canLog && <button type="button" data-tour="today-feedback" className={`btn flex-1 ${s.status === 'planned' ? 'btn-filled' : 'btn-tonal'}`} onClick={() => sheets.openFeedback(s)}><Check size={18} />{isGoal(s.discipline) ? (s.status === 'planned' ? t('Inserisci il risultato') : t('Modifica il risultato')) : s.status === 'planned' ? t('Completa & inserisci feedback') : t('Modifica feedback')}</button>}
          {(canEdit || (isGoal(s.discipline) && canLog)) && <button type="button" className="btn btn-tonal" onClick={() => sheets.openDetail(s)}>{t('Dettagli')}</button>}
        </div>
        </>}
      </article>
    )
    return body
  }

  return (
    <div>
      <PageHeader title={t('Oggi')} sub={isCoachView ? `${db.athlete.name} · ${fmtLong(today)}` : fmtLong(today)}
        action={<div className="flex items-center gap-2"><Mascot who="coach-run" kind="bust" className="h-10 w-10 shrink-0" /><button type="button" className="btn btn-tonal !h-9 !px-3 !text-label-medium" onClick={() => sheets.openQuickTimer()}><Timer size={16} />{t('Timer rapido')}</button></div>} />
      <SourcePicker />
      {coachName && (
        <p className="mb-3 flex items-center gap-1.5 text-body-medium" data-testid="my-coach">
          <UserCheck size={16} className="shrink-0 text-primary" />
          <span className="text-on-surface-variant">{t('Il tuo coach')}:</span>
          <span className="min-w-0 truncate font-semibold text-on-surface">{coachName}</span>
        </p>
      )}

      <div className="space-y-3">
        {list.length ? list.map((s) => <Card key={s.id} s={s} />) : (
          <EmptyState icon={CalendarOff} title={t('Nessun allenamento oggi')} text={upcoming ? t('Prossimo: {title} · {date}', { title: upcoming.title, date: fmtDay(upcoming.date) }) : t('Il piano non ha altre sessioni in programma.')}
            action={(canEdit || sheets.stravaImport) && <div className="flex flex-wrap justify-center gap-2">
              {canEdit && <button type="button" className="btn btn-filled" onClick={() => sheets.openNew(today)}><Plus size={18} />{t('Aggiungi allenamento')}</button>}
              {sheets.stravaImport && <button type="button" className={`btn ${canEdit ? 'btn-tonal' : 'btn-filled'}`} data-testid="strava-import-today" onClick={() => sheets.openStravaImport(today)}><StravaLogo className="h-4" />{t('Importa da Strava')}</button>}
            </div>} />
        )}
        {!list.length && upcoming && (
          <button type="button" className="card w-full p-4 text-left" onClick={() => sheets.openDetail(upcoming)}>
            <span className="label">{t('In arrivo')}</span>
            <span className="text-title-medium text-on-surface">{upcoming.title}</span>
          </button>
        )}

        <section data-tour="today-week" className="card p-4">
          <h3 className="mb-2.5 text-title-small text-on-surface">{t('Questa settimana')}</h3>
          <div className="grid grid-cols-7 gap-1.5">
            {week.map((d) => {
              const ss = db.sessions.filter((s) => s.date === d)
              const done = ss.length > 0 && ss.every((s) => s.status !== 'planned')
              const isToday = d === today
              return (
                <button key={d} type="button" onClick={() => onGoPlan(d)} className={`flex flex-col items-center gap-1 rounded-md py-1.5 text-label-small ${isToday ? 'bg-secondary-container font-bold text-on-secondary-container' : 'text-on-surface-variant'}`} aria-label={fmtLong(d)}>
                  <span className="uppercase">{fmtDay(d, { weekday: 'narrow' })}</span>
                  <span className={`text-title-small ${isToday ? 'text-on-secondary-container' : 'text-on-surface'}`}>{Number(d.slice(8))}</span>
                  <span className="flex h-3 items-center gap-0.5">
                    {ss.slice(0, 3).map((s) => <span key={s.id} className={`h-2 w-2 rounded-full ${done ? 'bg-success' : DISCIPLINES[s.discipline].dot}`} />)}
                  </span>
                </button>
              )
            })}
          </div>
          <button type="button" className="btn btn-tonal mt-3 w-full" onClick={() => onGoPlan(addDays(today, 0))}>{t('Apri il piano')}</button>
        </section>
      </div>
      {sheets.node}
    </div>
  )
}
