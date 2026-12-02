import { useState } from 'react'
import {
  ArrowUpDown,
  ChartNoAxesColumn,
  ChevronRight,
  Flag,
  MessageSquare,
  Plus,
  Settings,
  Users,
} from 'lucide-react'
import { t } from '../i18n'
import { ManageAthleteSheet, NewAthleteSheet } from '../components/AthleteSheets'
import { ImportExportSheet } from '../components/ImportExport'
import { SourcePicker, SyncBadge, useActive } from '../components/common'
import { WorkoutRow } from '../components/Workout'
import { useWorkoutSheets } from '../components/WorkoutSheets'
import { Badge, EmptyState, PageHeader, Segmented } from '../components/ui'
import { getGroupColor, getGroupIcon } from '../lib/branding'
import { FEELS, STATUS_BADGE, STATUS_LABEL } from '../lib/disciplines'
import { addDays, fmtDay, todayISO, weekStart } from '../lib/dates'
import { lastCompleted, periodStats } from '../lib/db'
import { athleteOverview } from '../lib/overview'
import { RacesPanel } from '../components/Races'
import { useEngine } from '../state/store'
import type { TrainingPlanDatabase, WorkoutSession } from '../types'

/** Coach: scheda Atleti. Atleta: Progressi. */
export default function Team({ onOpenPlan }: { onOpenPlan: (date?: string) => void }) {
  const e = useEngine()
  return e.role === 'coach' ? <CoachView onOpenPlan={onOpenPlan} /> : <Progress />
}

// ================= Coach =================
function CoachView({ onOpenPlan }: { onOpenPlan: (date?: string) => void }) {
  const e = useEngine()
  const [newOpen, setNewOpen] = useState(false)
  const [manage, setManage] = useState<string | null>(null)
  const [ieSourceId, setIeSourceId] = useState<string | null>(null)
  const today = todayISO()
  const mon = weekStart(today)
  // Solo atleti individuali: eventuali vecchi gruppi presenti nei dati non vengono mostrati
  const isGroup = (db: TrainingPlanDatabase) => db.athlete.targetKind === 'group' || (db.athlete.members && db.athlete.members.length > 0)
  const filteredList = e.sources().filter((s) => {
    if (s.kind !== 'coach-athlete' && s.kind !== 'demo') return false
    const db = e.dbOf(s.id)
    return !!db && !isGroup(db)
  })
  const pros = filteredList
  // panoramica: chi ha più bisogno di attenzione per primo
  const overviews = filteredList
    .map((src) => ({ s: src, db: e.dbOf(src.id)! }))
    .map((x) => ({ ...x, o: athleteOverview(x.db, today) }))
    .sort((a, b) => b.o.attention - a.o.attention)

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
            <button
              data-tour="team-import"
              className="icon-btn"
              onClick={() => setIeSourceId(filteredList[0]?.id ?? 'personal')}
              aria-label={t('Importa / Esporta')}
            >
              <ArrowUpDown size={18} />
            </button>
            <button data-tour="team-add" className="btn btn-primary" onClick={() => setNewOpen(true)}>
              <Plus size={16} />
              {t('Aggiungi')}
            </button>
          </div>
        }
      />
      {filteredList.length > 0 && (
        <section className="card mb-2 overflow-hidden" data-testid="overview" aria-label={t('Panoramica atleti')}>
          <p className="label !mb-0 px-2.5 pt-2">{t('Panoramica')}</p>
          <ul className="divide-y divide-line">
            {overviews.map(({ s: src, db, o }) => (
              <li key={src.id}>
                <button
                  type="button"
                  className="flex w-full flex-col gap-1 px-2.5 py-2 text-left hover:bg-line/40"
                  onClick={() => { e.setActive(src.id); onOpenPlan() }}
                  aria-label={`${t('Vedi piano')}: ${db.athlete.name}`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate font-semibold">{db.athlete.name.replace(/\s*\(.*$/, '')}</span>
                    <span className="flex shrink-0 items-center gap-2 text-xs">
                      <span className="text-muted">{o.weekDone}/{o.weekSessions}</span>
                      {(o.weekPlannedKm > 0 || o.weekDoneKm > 0) && <span className="text-muted">{o.weekDoneKm}/{o.weekPlannedKm} km</span>}
                      {o.today === 'none' ? <Badge className="bg-line/60 text-muted">{t('Riposo')}</Badge> : <Badge className={STATUS_BADGE[o.today]}>{t(STATUS_LABEL[o.today])}</Badge>}
                    </span>
                  </span>
                  {o.race && o.race.days <= 60 && (
                    <span className="flex items-center gap-1 text-[11px] font-semibold text-brand"><Flag size={11} />{o.race.title} · {o.race.distanceKm} km · {o.race.days === 0 ? t('oggi') : o.race.days === 1 ? t('domani') : t('tra {n} giorni', { n: o.race.days })}</span>
                  )}
                  {(o.flags.length > 0 || o.missing > 0) && (
                    <span className="flex flex-wrap gap-1 text-[11px] font-semibold">
                      {o.pain.map((p) => <span key={p.zone} className="rounded-md bg-exp/10 px-1.5 py-0.5 text-exp">{p.zone} {p.level}/10 {p.trend === 'up' ? '↑' : p.trend === 'down' ? '↓' : ''}</span>)}
                      {o.flags.filter((f) => f.kind === 'rpe' || f.kind === 'note').map((f) => <span key={f.kind} className="rounded-md bg-warn/15 px-1.5 py-0.5 text-warn">{f.kind === 'rpe' ? f.text : `${t('Commento da leggere')}: ${f.text}`}</span>)}
                      {o.missing > 0 && <span className="rounded-md bg-line/70 px-1.5 py-0.5 text-muted">{t('Da registrare')}: {o.missing}</span>}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="space-y-2">
        {filteredList.length === 0 && (
          <EmptyState
            icon={Users}
            title={t('Nessun atleta individuale')}
            text={t('Aggiungi un atleta individuale.')}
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
          const card = (
            <article
              data-tour="team-card"
              className="card cursor-pointer space-y-2 p-2.5 transition-transform active:scale-[0.99]"
              role="link"
              tabIndex={0}
              aria-label={`${t('Vedi piano')}: ${db.athlete.name}`}
              onClick={() => { e.setActive(s.id); onOpenPlan() }}
              onKeyDown={(ev) => { if (ev.key === 'Enter' && ev.target === ev.currentTarget) { e.setActive(s.id); onOpenPlan() } }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${groupColor.bg} ${groupColor.border}`}
                  >
                    <GroupIconComp size={22} className={groupColor.text} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge className={`font-bold ${groupColor.bg} ${groupColor.text}`}>
                        <GroupIconComp size={12} />
                        {t('Individual Athlete')}
                      </Badge>
                    </div>
                    <h2 className="mt-1 truncate text-base font-bold">
                      {db.athlete.name}
                      {s.kind === 'demo' && <span className="ml-2 text-xs font-semibold text-muted">{t('demo')}</span>}
                    </h2>
                    <p className="truncate text-sm text-muted">{db.athlete.focus || t('Nessun obiettivo indicato')}</p>
                  </div>
                </div>
                <div className="flex items-center shrink-0">
                  <button className="icon-btn" onClick={(ev) => { ev.stopPropagation(); setManage(s.id) }} aria-label={t('Impostazioni')}>
                    <Settings size={18} />
                  </button>
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="font-semibold">{t('Questa settimana')}</span>
                  <span className="text-muted">
                    {st.done + st.partial}/{ws.length}
                  </span>
                </div>
                <div
                  className="h-2 overflow-hidden rounded-full bg-line"
                  role="progressbar"
                  aria-valuenow={pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full rounded-full bg-brand transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-line pt-2 text-xs">
                <div className="flex items-center gap-1.5 text-muted">
                  <SyncBadge status={e.statusOf(s.id).status} />
                  {last && <span>· {t('Ultimo: {date}', { date: fmtDay(last.date) })}</span>}
                </div>
                <button
                  className="inline-flex items-center gap-1 font-semibold text-brand"
                  onClick={() => {
                    e.setActive(s.id)
                    onOpenPlan()
                  }}
                >
                  {t('Vedi piano')} <ChevronRight size={14} />
                </button>
              </div>
            </article>
          )
          return <div key={s.id}>{card}</div>
        })}

        {feedbacks.length > 0 && (
          <section className="mt-4 space-y-2">
            <h3 className="px-1 text-xs font-bold uppercase tracking-wider text-muted">
              {t('Ultimi feedback')}
            </h3>
            <div className="space-y-2">
              {feedbacks.map(({ s, x }) => {
                const f = x.feedback!
                const feel = FEELS.find((item) => item.id === f.feel)
                return (
                  <div key={x.id} className="card flex items-start gap-2 p-2.5 text-sm">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand">
                      <MessageSquare size={14} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate font-bold">{s.name}</p>
                        <span className="text-[11px] text-muted">{fmtDay(x.date)}</span>
                      </div>
                      <p className="text-xs text-muted">{x.title}</p>
                      {f.comment && <p className="mt-1 text-xs italic">«{f.comment}»</p>}
                      <div className="mt-1 flex flex-wrap gap-2 text-xs font-semibold">
                        {f.rpe && <span className="text-brand">RPE {f.rpe}/10</span>}
                        {f.distanceKm ? <span>{f.distanceKm} km{f.avgPace ? ` · ${f.avgPace} /km` : ''}</span> : null}
                        {feel && <span>{feel.emoji} {t(feel.label)}</span>}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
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
            <div key={i} className="flex flex-1 flex-col items-center gap-1">
              <span className="text-[10px] text-muted">
                {d.v ? `${d.v}${unit}` : ''}
              </span>
              <div className="flex h-20 w-full items-end justify-center rounded-lg bg-line/40">
                <div
                  className="w-full rounded-lg bg-brand transition-all"
                  style={{ height: `${Math.max(h, 4)}%` }}
                  title={`${d.label}: ${d.v}${unit}`}
                />
              </div>
              <span className="truncate text-[10px] text-muted">{d.label}</span>
            </div>
          )
        })}
      </div>
      <p className="text-right text-[10px] text-muted">{label}</p>
    </div>
  )
}

const sessionsLogged = (db: TrainingPlanDatabase) =>
  db.sessions.filter((s) => s.status === 'done' || s.status === 'partial')

function Progress() {
  const { src, db, canEdit, canLog } = useActive()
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
  const hasKm = logged.some((s) => (s.feedback?.distanceKm ?? 0) > 0)
  const kmWeeks = Array.from({ length: 6 }, (_, i) => addDays(mon, (i - 5) * 7)).map((w) => ({
    v: Math.round(periodStats(db.sessions.filter((s) => s.date >= w && s.date <= addDays(w, 6))).km * 10) / 10,
    label: fmtDay(w, { day: 'numeric', month: 'numeric' }),
  }))
  const history = [...logged].reverse().slice(0, 15)
  const Stat = ({ v, l }: { v: string; l: string }) => (
    <div className="rounded-lg bg-bg p-2.5">
      <p className="text-lg font-extrabold">{v}</p>
      <p className="text-xs text-muted">{l}</p>
    </div>
  )

  return (
    <div>
      <PageHeader title={t('Progressi')} sub={db.athlete.name} />
      <SourcePicker />
      <div className="space-y-2">
        <div data-tour="progress-stats" className="card space-y-2 p-2.5">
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
            {hasKm && (
              <div className="col-span-2">
                <Stat v={`${Math.round(st.km * 10) / 10} km`} l={t('Chilometri')} />
              </div>
            )}
          </div>
        </div>
        <RacesPanel sessions={db.sessions} today={today} onOpen={(x) => sheets.openDetail(x)} />
        <section className="card p-2.5">
          <h3 className="mb-2 font-bold">{t('Ore a settimana (ultime 6)')}</h3>
          <BarChart data={weeks} label={t('Ore a settimana')} unit=" h" />
        </section>
        {hasKm && (
          <section className="card p-2.5">
            <h3 className="mb-2 font-bold">{t('Km a settimana (ultime 6)')}</h3>
            <BarChart data={kmWeeks} label={t('Km a settimana')} unit=" km" />
          </section>
        )}
        <section className="card p-2.5">
          <h3 className="mb-2 font-bold">{t('Trend RPE')}</h3>
          {rpe.length ? (
            <BarChart data={rpe} label={t('Trend RPE')} unit="" max={10} />
          ) : (
            <p className="text-sm text-muted">
              {t('Completa qualche allenamento con il feedback per vedere il trend.')}
            </p>
          )}
        </section>
        <section>
          <h3 className="mb-2 px-1 font-bold">{t('Storico allenamenti')}</h3>
          {history.length ? (
            <div className="space-y-2">
              {history.map((s: WorkoutSession) => (
                <div key={s.id}>
                  <p className="px-1 text-xs text-muted">{fmtDay(s.date)}</p>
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
