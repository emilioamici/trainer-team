import { useState } from 'react'
import { ChartNoAxesColumn } from 'lucide-react'
import { t } from '../i18n'
import { MeasurementsPanel } from '../components/MeasurementsPanel'
import { SourcePicker, useActive } from '../components/common'
import { WorkoutRow } from '../components/Workout'
import { useWorkoutSheets } from '../components/WorkoutSheets'
import { Mascot } from '../components/Mascot'
import { EmptyState, PageHeader, Segmented } from '../components/ui'
import { addDays, fmtDay, todayISO, weekStart } from '../lib/dates'
import { newMeasurement, periodStats, removeMeasurement, upsertMeasurement } from '../lib/db'
import type { TrainingPlanDatabase, WorkoutSession } from '../types'

export default function Team(_props: { onOpenPlan: (date?: string) => void }) {
  return <Progress />
}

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
