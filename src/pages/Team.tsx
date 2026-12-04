import { useState } from 'react'
import {
  ArrowUpDown,
  ChartNoAxesColumn,
  ChevronDown,
  ChevronRight,
  MessageSquare,
  Plus,
  Settings,
  Users,
} from 'lucide-react'
import { t } from '../i18n'
import { focusText } from '../lib/labels'
import { ManageAthleteSheet, NewAthleteSheet } from '../components/AthleteSheets'
import { GroupDetailSheet, MemberHistorySheet } from '../components/GroupHistorySheets'
import { ImportExportSheet } from '../components/ImportExport'
import { MeasurementsPanel } from '../components/MeasurementsPanel'
import { SourcePicker, SyncBadge, useActive } from '../components/common'
import { WorkoutDetail, WorkoutRow } from '../components/Workout'
import { useWorkoutSheets } from '../components/WorkoutSheets'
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

/** Coach: `kind` sceglie la scheda (Gruppi o Atleti). Atleta: Progressi. */
export default function Team({ kind, onOpenPlan }: { kind: 'groups' | 'athletes'; onOpenPlan: (date?: string) => void }) {
  const e = useEngine()
  return e.role === 'coach' ? <CoachView kind={kind} onOpenPlan={onOpenPlan} /> : <Progress />
}

// ================= Coach =================
function CoachView({ kind, onOpenPlan }: { kind: 'groups' | 'athletes'; onOpenPlan: (date?: string) => void }) {
  const e = useEngine()
  const [newOpen, setNewOpen] = useState(false)
  const [manage, setManage] = useState<string | null>(null)
  const [ieSourceId, setIeSourceId] = useState<string | null>(null)
  const [selectedGroupDb, setSelectedGroupDb] = useState<TrainingPlanDatabase | null>(null)
  const [selectedMemberName, setSelectedMemberName] = useState<string | null>(null)
  const [viewSession, setViewSession] = useState<WorkoutSession | null>(null)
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

  const isGroup = (db: TrainingPlanDatabase) =>
    db.athlete.targetKind === 'group' || (db.athlete.members && db.athlete.members.length > 0)

  const groups = list.filter((s) => {
    const db = e.dbOf(s.id)
    return db ? isGroup(db) : false
  })
  const pros = list.filter((s) => {
    const db = e.dbOf(s.id)
    return db ? !isGroup(db) : false
  })

  const filteredList = kind === 'groups' ? groups : pros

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
        title={kind === 'groups' ? t('Gruppi') : t('Atleti')}
        sub={kind === 'groups' ? (groups.length === 1 ? t('1 gruppo') : t('{n} gruppi', { n: groups.length })) : pros.length === 1 ? t('1 atleta individuale') : t('{n} atleti individuali', { n: pros.length })}
        action={
          <div className="flex items-center gap-2">
            <button
              data-tour="team-import"
              className="icon-btn"
              onClick={() => setIeSourceId(filteredList[0]?.id ?? list[0]?.id ?? 'personal')}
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
      <div className="space-y-3">
        {filteredList.length === 0 && (
          <EmptyState
            icon={Users}
            title={kind === 'groups' ? t('Nessun gruppo') : t('Nessun atleta individuale')}
            text={kind === 'groups' ? t('Aggiungi un gruppo della scuola tennis.') : t('Aggiungi un atleta individuale.')}
          />
        )}
        {filteredList.map((s) => {
          const db = e.dbOf(s.id)
          if (!db) return null
          const isGrp = isGroup(db)
          const groupColor = getGroupColor(db.athlete.color, isGrp)
          const GroupIconComp = getGroupIcon(db.athlete.icon, isGrp)
          const ws = db.sessions.filter((x) => x.date >= mon && x.date <= addDays(mon, 6))
          const st = periodStats(ws)
          const last = lastCompleted(db)
          const pct = ws.length ? Math.round(((st.done + st.partial) / ws.length) * 100) : 0
          const open = !closed.includes(s.id)
          const card = (
            <article data-tour="team-card" className={`card p-3 ${open ? 'space-y-3' : 'space-y-2'}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border ${groupColor.bg} ${groupColor.border}`}
                  >
                    {db.athlete.sport
                      ? <img src={`${import.meta.env.BASE_URL}brand/mascot-${mascotFileOf(db.athlete.sport, db.athlete.mascot)}-bust.webp`} alt="" draggable={false} data-testid="sport-mascot" className="h-full w-full scale-125 select-none object-cover object-top" />
                      : <GroupIconComp size={18} className={groupColor.text} />}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge className={`shrink-0 whitespace-nowrap font-bold ${groupColor.bg} ${groupColor.text}`}>
                        <GroupIconComp size={12} />
                        {isGrp ? t('Gruppo ({n})', { n: db.athlete.members?.length ?? 0 }) : t('Atleta individuale')}{db.athlete.sport ? ` · ${t(SPORT_LABEL[db.athlete.sport])}` : ''}
                      </Badge>
                      {db.athlete.schedule && <span className="truncate text-xs text-muted">{db.athlete.schedule}</span>}
                    </div>
                    <h2
                      className={`mt-0.5 line-clamp-2 text-base font-bold leading-snug ${
                        'cursor-pointer hover:text-brand transition-colors'
                      }`}
                      onClick={() => {
                        if (isGrp) setSelectedGroupDb(db)
                        else { e.setActive(s.id); onOpenPlan() }
                      }}
                    >
                      {db.athlete.name}
                      {s.kind === 'demo' && <span className="ml-2 text-xs font-semibold text-muted">{t('demo')}</span>}
                    </h2>
                    {open && <p className="truncate text-sm text-muted">{focusText(db.athlete.focus) || t('Nessun obiettivo indicato')}</p>}
                  </div>
                </div>
                <div className="flex items-center shrink-0 gap-1">
                  <button className="icon-btn !min-h-9 !min-w-9" onClick={(ev) => { ev.stopPropagation(); setManage(s.id) }} aria-label={t('Impostazioni')}>
                    <Settings size={18} />
                  </button>
                  <button className="icon-btn !min-h-9 !min-w-9" onClick={() => toggleCard(s.id)} aria-expanded={open} aria-label={`${open ? t('Comprimi') : t('Espandi')}: ${db.athlete.name}`}>
                    <ChevronDown size={18} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
                  </button>
                </div>
              </div>

              {!open && (
                <div className="flex items-center gap-2 text-xs">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                    <div className="h-full rounded-full bg-gradient-to-r from-brand via-blue-500 to-warn" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-muted">{st.done + st.partial}/{ws.length}</span>
                </div>
              )}

              {open && isGrp && (
                <div className="space-y-2 rounded-2xl border border-line/60 bg-bg/50 p-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-muted">
                      {t('Allievi del gruppo ({n})', { n: (db.athlete.members ?? []).length })}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedGroupDb(db)}
                      className="font-bold text-brand hover:underline flex items-center gap-0.5"
                    >
                      {t('Apri gruppo')} <ChevronRight size={13} />
                    </button>
                  </div>
                  {db.athlete.members && db.athlete.members.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {db.athlete.members.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            setSelectedGroupDb(db)
                            setSelectedMemberName(m)
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink transition hover:border-brand/50 hover:bg-surface/90 hover:text-brand active:scale-95 shadow-sm"
                          title={t('Tocca per vedere lo storico di {name}', { name: m })}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-brand" />
                          {m}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {open && <div>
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
                    className="h-full rounded-full bg-gradient-to-r from-brand via-blue-500 to-warn transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>}
              {open && <div className="flex items-center justify-between border-t border-line pt-2 text-xs">
                <div className="flex items-center gap-1.5 text-muted">
                  <SyncBadge status={e.statusOf(s.id).status} />
                  {last && <span>· {t('Ultimo: {date}', { date: fmtDay(last.date) })}</span>}
                </div>
                <button
                  className="inline-flex items-center gap-1 font-semibold text-brand"
                  onClick={(ev) => {
                    ev.stopPropagation()
                    e.setActive(s.id)
                    onOpenPlan()
                  }}
                >
                  {t('Vedi piano')} <ChevronRight size={14} />
                </button>
              </div>}
            </article>
          )
          return <div key={s.id}>{card}</div>
        })}

        {feedbacks.length > 0 && (
          <section className="mt-4 space-y-1.5">
            <button type="button" onClick={toggleFb} aria-expanded={!fbClosed} className="flex w-full items-center justify-between px-1 py-1 text-xs font-bold uppercase tracking-wider text-muted">
              <span>{t('Ultimi feedback')} <span className="font-semibold normal-case tracking-normal">({feedbacks.length})</span></span>
              <ChevronDown size={16} className={`transition-transform ${fbClosed ? '' : 'rotate-180'}`} />
            </button>
            {!fbClosed && <div className="card divide-y divide-line/60 overflow-hidden">
              {feedbacks.map(({ s, x }) => {
                const f = x.feedback!
                const feel = FEELS.find((item) => item.id === f.feel)
                return (
                  <div key={x.id} className="flex items-start gap-2.5 px-3 py-2 text-sm">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand">
                      <MessageSquare size={12} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate text-sm font-bold">{s.name}</p>
                        <span className="shrink-0 text-[11px] text-muted">{fmtDay(x.date)}</span>
                      </div>
                      <p className="truncate text-xs text-muted">{x.title}</p>
                      {f.comment && <p className="truncate text-xs italic">«{f.comment}»</p>}
                      {(f.rpe || feel) && (
                        <div className="flex flex-wrap gap-x-2 text-xs font-semibold">
                          {f.rpe && <span className="text-brand">RPE {f.rpe}/10</span>}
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
        defaultKind={kind === 'groups' ? 'group' : 'individual'}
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
      <GroupDetailSheet
        open={!!selectedGroupDb && !selectedMemberName}
        onClose={() => setSelectedGroupDb(null)}
        db={selectedGroupDb}
        onSelectMember={(m) => setSelectedMemberName(m)}
        onOpenManage={() => {
          if (!selectedGroupDb) return
          const src = list.find((s) => e.dbOf(s.id)?.meta.dbId === selectedGroupDb.meta.dbId)
          if (src) setManage(src.id)
        }}
        onOpenPlan={() => {
          if (!selectedGroupDb) return
          const src = list.find((s) => e.dbOf(s.id)?.meta.dbId === selectedGroupDb.meta.dbId)
          if (src) {
            e.setActive(src.id)
            onOpenPlan()
          }
        }}
      />
      <MemberHistorySheet
        open={!!selectedMemberName}
        onClose={() => setSelectedMemberName(null)}
        memberName={selectedMemberName}
        db={selectedGroupDb}
        onOpenSession={(sess) => setViewSession(sess)}
      />
      <WorkoutDetail
        s={viewSession}
        onClose={() => setViewSession(null)}
        canEdit={false}
        canLog={false}
        onEdit={() => {}}
        onFeedback={() => {}}
        onDuplicate={() => {}}
        onDelete={() => {}}
        groupMembers={selectedGroupDb?.athlete.members ?? []}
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
                  className="w-full rounded-lg bg-gradient-to-t from-brand to-sky-400 transition-all shadow-sm"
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
  const { e, src, db, canEdit, canLog, members } = useActive()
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
    v:
      periodStats(db.sessions.filter((s) => s.date >= w && s.date <= addDays(w, 6))).minutes /
      60,
    label: fmtDay(w, { day: 'numeric', month: 'numeric' }),
  }))
  const history = [...logged].reverse().slice(0, 15)
  const Stat = ({ v, l }: { v: string; l: string }) => (
    <div className="rounded-2xl bg-bg p-3">
      <p className="text-2xl font-extrabold">{v}</p>
      <p className="text-xs text-muted">{l}</p>
    </div>
  )

  return (
    <div>
      <PageHeader title={t('Progressi')} sub={db.athlete.name} />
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
          <h3 className="mb-2 font-bold">{t('Ore a settimana (ultime 6)')}</h3>
          <BarChart data={weeks} label={t('Ore a settimana')} unit=" h" />
        </section>
        <section className="card p-4">
          <h3 className="mb-2 font-bold">{t('Trend RPE')}</h3>
          {rpe.length ? (
            <BarChart data={rpe} label={t('Trend RPE')} unit="" max={10} />
          ) : (
            <p className="text-sm text-muted">
              {t('Completa qualche allenamento con il feedback per vedere il trend.')}
            </p>
          )}
        </section>
        {db.athlete.targetKind !== 'group' && ((db.measurements?.length ?? 0) > 0 || canEdit) && (
          <section>
            <h3 className="mb-2 px-1 font-bold">{t('Test e misurazioni')}</h3>
            <div className="card p-3">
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
          <h3 className="mb-2 px-1 font-bold">{t('Storico allenamenti')}</h3>
          {history.length ? (
            <div className="space-y-2">
              {history.map((s: WorkoutSession) => (
                <div key={s.id}>
                  <p className="px-1 text-xs text-muted">{fmtDay(s.date)}</p>
                  <WorkoutRow
                    s={s}
                    groupMembers={members}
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
