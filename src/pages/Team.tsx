import { useState } from 'react'
import {
  ArrowUpDown,
  ChartNoAxesColumn,
  ChevronDown,
  ChevronRight,
  MessageSquare,
  ReceiptText,
  Plus,
  Settings,
  Users,
} from 'lucide-react'
import { t } from '../i18n'
import { focusText } from '../lib/labels'
import { ManageAthleteSheet, NewAthleteSheet } from '../components/AthleteSheets'
import { RecapSheet } from '../components/RecapSheet'
import { ImportExportSheet } from '../components/ImportExport'
import { MeasurementsPanel } from '../components/MeasurementsPanel'
import { SourcePicker, SyncBadge, useActive } from '../components/common'
import { WorkoutRow } from '../components/Workout'
import { useWorkoutSheets } from '../components/WorkoutSheets'
import { Mascot } from '../components/Mascot'
import { Badge, EmptyState, PageHeader, Segmented } from '../components/ui'
import { getGroupColor, getGroupIcon } from '../lib/branding'
import { FEELS } from '../lib/disciplines'
import { addDays, fmtDay, todayISO, weekStart } from '../lib/dates'
import { lastCompleted, newMeasurement, periodStats, removeMeasurement, upsertMeasurement } from '../lib/db'
import { mascotFileOf, SPORT_LABEL } from '../lib/mascots'
import { useEngine } from '../state/store'
import type { TrainingPlanDatabase, WorkoutSession } from '../types'

const CLOSED_KEY = 'trainer:team_closed'
const FB_KEY = 'trainer:team_feedback_closed'
const readFbClosed = (): boolean => { try { return localStorage.getItem(FB_KEY) === '1' } catch { return false } }
const readClosed = (): string[] => { try { const v = JSON.parse(localStorage.getItem(CLOSED_KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [] } catch { return [] } }

/** Coach: elenco atleti. Atleta: Progressi. */
export default function Team({ onOpenPlan }: { onOpenPlan: (date?: string) => void }) {
  const e = useEngine()
  return e.role === 'coach' ? <CoachView onOpenPlan={onOpenPlan} /> : <Progress />
}

// ================= Coach =================
function CoachView({ onOpenPlan }: { onOpenPlan: (date?: string) => void }) {
  const e = useEngine()
  const [newOpen, setNewOpen] = useState(false)
  const [recapOpen, setRecapOpen] = useState(false)
  const [manage, setManage] = useState<string | null>(null)
  const [ieSourceId, setIeSourceId] = useState<string | null>(null)
  const [closed, setClosed] = useState<string[]>(readClosed)
  const [fbClosed, setFbClosed] = useState(readFbClosed)
  const toggleFb = () => setFbClosed((c) => {
    try { localStorage.setItem(FB_KEY, c ? '0' : '1') } catch { /* ignora */ }
    return !c
  })
  const toggleCard = (id: string) => setClosed((c) => {
    const next = c.includes(id) ? c.filter((x) => x !== id) : [...c, id]
    try { localStorage.setItem(CLOSED_KEY, JSON.stringify(next)) } catch { /* ignora */ }
    return next
  })
  const today = todayISO()
  const mon = weekStart(today)
  const list = e.sources().filter((s) => s.kind === 'coach-athlete' || s.kind === 'demo')

  // i vecchi «gruppi» (gestione rimossa) restano nei dati ma non compaiono più
  const filteredList = list.filter((s) => {
    const db = e.dbOf(s.id)
    return !!db && db.athlete.targetKind !== 'group' && !(db.athlete.members && db.athlete.members.length > 0)
  })
  const pros = filteredList

  const feedbacks = filteredList
    .flatMap((s) => {
      const db = e.dbOf(s.id)
      return (db?.sessions ?? [])
        .filter((x) => x.feedback && (x.feedback.comment || x.feedback.rpe))
        .map((x) => ({ s, x }))
    })
    .sort((a, b) => b.x.feedback!.loggedAt.localeCompare(a.x.feedback!.loggedAt))
    .slice(0, 6)

  return (
    <div>
      <PageHeader
        title={t('Atleti')}
        sub={pros.length === 1 ? t('1 atleta individuale') : t('{n} atleti individuali', { n: pros.length })}
        action={
          <div className="flex items-center gap-2">
            <button type="button" className="icon-btn" onClick={() => setRecapOpen(true)} aria-label={t('Riepilogo mensile')}>
              <ReceiptText size={20} />
            </button>
            <button
              type="button"
              data-tour="team-import"
              className="icon-btn"
              onClick={() => setIeSourceId(filteredList[0]?.id ?? list[0]?.id ?? 'personal')}
              aria-label={t('Importa / Esporta')}
            >
              <ArrowUpDown size={20} />
            </button>
            <button type="button" data-tour="team-add" className="btn btn-filled" onClick={() => setNewOpen(true)}>
              <Plus size={18} />
              {t('Aggiungi')}
            </button>
          </div>
        }
      />
      <div className="space-y-3">
        {filteredList.length === 0 && (
          <EmptyState
            icon={Users}
            title={t('Nessun atleta')}
            text={t('Aggiungi un atleta.')}
          />
        )}
        {filteredList.map((s) => {
          const db = e.dbOf(s.id)
          if (!db) return null
          const groupColor = getGroupColor(db.athlete.color, false)
          const GroupIconComp = getGroupIcon(db.athlete.icon, false)
          const ws = db.sessions.filter((x) => x.date >= mon && x.date <= addDays(mon, 6))
          const st = periodStats(ws)
          const last = lastCompleted(db)
          const pct = ws.length ? Math.round(((st.done + st.partial) / ws.length) * 100) : 0
          const open = !closed.includes(s.id)
          const card = (
            <article data-tour="team-card" className={`card p-4 ${open ? 'space-y-3' : 'space-y-2'}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border ${groupColor.bg} ${groupColor.border}`}
                  >
                    {db.athlete.sport
                      ? <img src={`${import.meta.env.BASE_URL}brand/mascot-${mascotFileOf(db.athlete.sport, db.athlete.mascot)}-face.webp`} alt="" draggable={false} data-testid="sport-mascot" className="h-full w-full select-none object-cover" />
                      : <GroupIconComp size={20} className={groupColor.text} />}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge className={`shrink-0 whitespace-nowrap ${groupColor.bg} ${groupColor.text}`}>
                        <GroupIconComp size={12} />
                        {t('Atleta')}{db.athlete.sport ? ` · ${t(SPORT_LABEL[db.athlete.sport])}` : ''}
                      </Badge>
                      {db.athlete.schedule && <span className="truncate text-body-small text-on-surface-variant">{db.athlete.schedule}</span>}
                    </div>
                    <h2
                      className="mt-0.5 line-clamp-2 cursor-pointer text-title-medium font-semibold leading-snug text-on-surface transition-colors hover:text-primary"
                      onClick={() => { e.setActive(s.id); onOpenPlan() }}
                    >
                      {db.athlete.name}
                      {s.kind === 'demo' && <span className="ml-2 text-label-small text-on-surface-variant">{t('demo')}</span>}
                    </h2>
                    {open && <p className="truncate text-body-medium text-on-surface-variant">{focusText(db.athlete.focus) || t('Nessun obiettivo indicato')}</p>}
                  </div>
                </div>
                <div className="flex items-center shrink-0 gap-1">
                  <button type="button" className="icon-btn" onClick={(ev) => { ev.stopPropagation(); setManage(s.id) }} aria-label={t('Impostazioni')}>
                    <Settings size={20} />
                  </button>
                  <button type="button" className="icon-btn" onClick={() => toggleCard(s.id)} aria-expanded={open} aria-label={`${open ? t('Comprimi') : t('Espandi')}: ${db.athlete.name}`}>
                    <ChevronDown size={20} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
                  </button>
                </div>
              </div>

              {!open && (
                <div className="flex items-center gap-2 text-body-small">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-container-highest" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                    <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-on-surface-variant">{st.done + st.partial}/{ws.length}</span>
                </div>
              )}

              {open && <div>
                <div className="mb-1.5 flex justify-between text-label-medium">
                  <span className="text-on-surface">{t('Questa settimana')}</span>
                  <span className="text-on-surface-variant">
                    {st.done + st.partial}/{ws.length}
                  </span>
                </div>
                <div
                  className="h-2 overflow-hidden rounded-full bg-surface-container-highest"
                  role="progressbar"
                  aria-valuenow={pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>}
              {open && <div className="flex items-center justify-between border-t border-outline-variant pt-2.5 text-body-small">
                <div className="flex items-center gap-1.5 text-on-surface-variant">
                  <SyncBadge status={e.statusOf(s.id).status} />
                  {last && <span>· {t('Ultimo: {date}', { date: fmtDay(last.date) })}</span>}
                </div>
                <button
                  type="button"
                  className="btn btn-text !h-8 !px-2"
                  onClick={(ev) => {
                    ev.stopPropagation()
                    e.setActive(s.id)
                    onOpenPlan()
                  }}
                >
                  {t('Vedi piano')} <ChevronRight size={16} />
                </button>
              </div>}
            </article>
          )
          return <div key={s.id}>{card}</div>
        })}

        {feedbacks.length > 0 && (
          <section className="mt-4 space-y-2">
            <button type="button" onClick={toggleFb} aria-expanded={!fbClosed} className="flex w-full items-center justify-between px-1 py-1 text-label-large text-on-surface-variant">
              <span>{t('Ultimi feedback')} <span className="font-normal">({feedbacks.length})</span></span>
              <ChevronDown size={18} className={`transition-transform ${fbClosed ? '' : 'rotate-180'}`} />
            </button>
            {!fbClosed && <div className="card divide-y divide-outline-variant overflow-hidden">
              {feedbacks.map(({ s, x }) => {
                const f = x.feedback!
                const feel = FEELS.find((item) => item.id === f.feel)
                return (
                  <div key={x.id} className="flex items-start gap-3 px-4 py-3 text-body-medium">
                    <span className="icon-tile mt-0.5 !h-8 !w-8">
                      <MessageSquare size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate text-title-small text-on-surface">{s.name}</p>
                        <span className="shrink-0 text-body-small text-on-surface-variant">{fmtDay(x.date)}</span>
                      </div>
                      <p className="truncate text-body-small text-on-surface-variant">{x.title}</p>
                      {f.comment && <p className="truncate text-body-small italic text-on-surface">«{f.comment}»</p>}
                      {(f.rpe || feel) && (
                        <div className="mt-0.5 flex flex-wrap gap-x-2 text-label-medium">
                          {f.rpe && <span className="text-primary">RPE {f.rpe}/10</span>}
                          {feel && <span>{feel.emoji} {t(feel.label)}</span>}
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>}
          </section>
        )}
      </div>

      <NewAthleteSheet
        open={newOpen}
        onClose={() => setNewOpen(false)}
        onCreated={(id) => {
          e.setActive(id)
          onOpenPlan()
        }}
      />
      <RecapSheet open={recapOpen} sources={filteredList} onClose={() => setRecapOpen(false)} />
      <ManageAthleteSheet
        sourceId={manage}
        onClose={() => setManage(null)}
        onOpenImportExport={(id) => setIeSourceId(id)}
      />
      <ImportExportSheet
        open={!!ieSourceId}
        initialAthleteSourceId={ieSourceId ?? undefined}
        onClose={() => setIeSourceId(null)}
      />
    </div>
  )
}

// ================= Athlete (Progressi) =================
/** Valore del grafico: al massimo un decimale (niente 1.4833333…). */
const fmtVal = (v: number) => String(Math.round(v * 10) / 10)
const BarChart = ({
  data,
  label,
  unit = '',
  max: userMax,
}: {
  data: { v: number; label: string }[]
  label: string
  unit?: string
  max?: number
}) => {
  const max = userMax ?? Math.max(...data.map((d) => d.v), 1)
  return (
    <div className="space-y-2">
      <div className="flex h-32 items-end gap-2 pt-2">
        {data.map((d, i) => {
          const h = Math.round((d.v / max) * 100)
          return (
            <div key={i} className="flex min-w-0 flex-1 basis-0 flex-col items-center gap-1">
              <span className="max-w-full truncate whitespace-nowrap text-[10px] text-on-surface-variant">
                {d.v ? `${fmtVal(d.v)}${unit}` : ''}
              </span>
              <div className="flex h-20 w-full items-end justify-center rounded-sm bg-surface-container-highest">
                <div
                  className="w-full rounded-sm bg-primary transition-all"
                  style={{ height: `${Math.max(h, 4)}%` }}
                  title={`${d.label}: ${fmtVal(d.v)}${unit}`}
                />
              </div>
              <span className="truncate text-[10px] text-on-surface-variant">{d.label}</span>
            </div>
          )
        })}
      </div>
      <p className="text-right text-[10px] text-on-surface-variant">{label}</p>
    </div>
  )
}

const sessionsLogged = (db: TrainingPlanDatabase) =>
  db.sessions.filter((s) => s.status === 'done' || s.status === 'partial')

function Progress() {
  const { e, src, db, canEdit, canLog } = useActive()
  const sheets = useWorkoutSheets(src, db, canEdit, canLog)
  const [period, setPeriod] = useState<'week' | 'month'>('week')
  if (!src || !db) return <PageHeader title={t('Progressi')} />
  const today = todayISO()
  const from = period === 'week' ? weekStart(today) : today.slice(0, 7) + '-01'
  const to = period === 'week' ? addDays(from, 6) : today.slice(0, 7) + '-31'
  const st = periodStats(db.sessions.filter((s) => s.date >= from && s.date <= to))
  const logged = sessionsLogged(db).sort((a, b) => a.date.localeCompare(b.date))
  const rpe = logged
    .filter((s) => s.feedback?.rpe)
    .slice(-12)
    .map((s) => ({ v: s.feedback!.rpe!, label: String(Number(s.date.slice(8))) }))
  const mon = weekStart(today)
  const weeks = Array.from({ length: 6 }, (_, i) => addDays(mon, (i - 5) * 7)).map((w) => ({
    v: Math.round((periodStats(db.sessions.filter((s) => s.date >= w && s.date <= addDays(w, 6))).minutes / 60) * 10) / 10,
    label: fmtDay(w, { day: 'numeric', month: 'numeric' }),
  }))
  const history = [...logged].reverse().slice(0, 15)
  const Stat = ({ v, l }: { v: string; l: string }) => (
    <div className="rounded-md bg-surface-container-high p-3">
      <p className="text-headline-small font-semibold text-on-surface">{v}</p>
      <p className="text-body-small text-on-surface-variant">{l}</p>
    </div>
  )

  return (
    <div>
      <PageHeader title={t('Progressi')} sub={db.athlete.name} action={<Mascot who="coach-run" kind="bust" className="h-11 w-11 shrink-0" />} />
      <SourcePicker />
      <div className="space-y-3">
        <div data-tour="progress-stats" className="card space-y-3 p-4">
          <Segmented
            id="period"
            value={period}
            onChange={setPeriod}
            options={[
              { value: 'week', label: t('Settimana') },
              { value: 'month', label: t('Mese') },
            ]}
          />
          <div className="grid grid-cols-2 gap-2">
            <Stat v={`${st.done + st.partial}/${st.planned}`} l={t('Sessioni completate')} />
            <Stat v={`${Math.round((st.minutes / 60) * 10) / 10} h`} l={t('Volume')} />
            <Stat
              v={`${st.planned > 0 ? Math.round(((st.done + st.partial) / st.planned) * 100) : 0}%`}
              l={t('Tasso completamento')}
            />
            <Stat
              v={st.avgRpe ? (Math.round(st.avgRpe * 10) / 10).toString() : '–'}
              l={t('RPE medio')}
            />
          </div>
        </div>
        <section className="card p-4">
          <h3 className="mb-2 text-title-medium text-on-surface">{t('Ore a settimana (ultime 6)')}</h3>
          <BarChart data={weeks} label={t('Ore a settimana')} unit=" h" />
        </section>
        <section className="card p-4">
          <h3 className="mb-2 text-title-medium text-on-surface">{t('Trend RPE')}</h3>
          {rpe.length ? (
            <BarChart data={rpe} label={t('Trend RPE')} unit="" max={10} />
          ) : (
            <p className="text-body-medium text-on-surface-variant">
              {t('Completa qualche allenamento con il feedback per vedere il trend.')}
            </p>
          )}
        </section>
        {((db.measurements?.length ?? 0) > 0 || canEdit) && (
          <section>
            <h3 className="section-label">{t('Test e misurazioni')}</h3>
            <div className="card p-4">
              <MeasurementsPanel
                measurements={db.measurements ?? []}
                editable={canEdit}
                onAdd={(m) => e.mutate(src.id, (d) => upsertMeasurement(d, newMeasurement(m), e.by()))}
                onRemove={(id) => e.mutate(src.id, (d) => removeMeasurement(d, id, e.by()))}
              />
            </div>
          </section>
        )}
        <section>
          <h3 className="section-label">{t('Storico allenamenti')}</h3>
          {history.length ? (
            <div className="space-y-2">
              {history.map((s: WorkoutSession) => (
                <div key={s.id}>
                  <p className="px-1 text-body-small text-on-surface-variant">{fmtDay(s.date)}</p>
                  <WorkoutRow
                    s={s}
                    onClick={() => sheets.openDetail(s)}
                  />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={ChartNoAxesColumn}
              title={t('Ancora nessun allenamento completato')}
              text={t('Quando segni una sessione come completata la trovi qui.')}
            />
          )}
        </section>
      </div>
      {sheets.node}
    </div>
  )
}
