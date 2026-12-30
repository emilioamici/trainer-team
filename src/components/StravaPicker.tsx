import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { t } from '../i18n'
import { fmtDay } from '../lib/dates'
import { autoPhases, combineActivities, filterBySport, isRunSport, matchLevel, splitsOf, paceOf, phaseResults, resultOf, type LapPhase, type Phase, type StravaActivity, type StravaLap } from '../lib/stravaMap'
import { activityLaps, listActivities, stravaStatus } from '../services/stravaService'
import type { PhaseResult, Split } from '../types'
import { StravaBadge, StravaLogo } from './StravaBadge'
import { Notice, SelectField, Sheet } from './ui'

export interface StravaPick { /** attività scelta (solo con una sola attività) */ activity?: StravaActivity; distanceKm?: number; durationMin?: number; avgPace?: string; splits?: Split[]; phases?: Partial<Record<'warmup' | 'main' | 'cooldown', PhaseResult>> }

const phaseOpts = (): { v: LapPhase; label: string }[] => [
  { v: 'warmup', label: t('Warm up') }, { v: 'main', label: t('Main set') }, { v: 'cooldown', label: t('Cool down') }, { v: 'skip', label: t('Escludi') },
]
const km = (m: number) => (m / 1000).toFixed(m >= 10000 ? 1 : 2)
/** Data e ora nel formato della lingua dell'utente. */
const when = (iso: string) => `${fmtDay(iso.slice(0, 10), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} ${iso.slice(11, 16)}`
const TONE = { good: 'text-success', near: 'text-warning', none: '' } as const
const DOT = { good: '🟢 ', near: '🟡 ', none: '' } as const

/** Atleta: sceglie un'attività Strava del giorno e ne porta i risultati nel feedback; per le corse a intervalli può assegnare i giri alle fasi. */
export function StravaPicker({ open, date, interval, run = true, all = false, sameDay = false, plan, onClose, onPick }: { open: boolean; date: string; interval: boolean; run?: boolean; /** gara: tutte le attività (corsa o no) */ all?: boolean; /** solo le attività di quel giorno (import di un allenamento libero) */ sameDay?: boolean; plan?: { km?: number; phases: Partial<Record<Phase, number>> }; onClose: () => void; onPick: (p: StravaPick) => void }) {
  const [state, setState] = useState<'load' | 'off' | 'ok'>('load')
  const [acts, setActs] = useState<StravaActivity[]>([])
  const [err, setErr] = useState('')
  const [sel, setSel] = useState<StravaActivity | null>(null)
  const [laps, setLaps] = useState<StravaLap[]>([])
  const [assign, setAssign] = useState<LapPhase[]>([])
  const [busy, setBusy] = useState(false)
  const [mode, setMode] = useState<'laps' | 'phases'>('laps')
  const [byPhase, setByPhase] = useState<Partial<Record<Phase, number>>>({})

  useEffect(() => {
    if (!open) return
    setErr(''); setSel(null); setLaps([]); setMode('laps'); setByPhase({}); setState('load')
    void (async () => {
      try {
        if (!(await stravaStatus()).connected) { setState('off'); return }
        const got = await listActivities(date)
        setActs((all ? got : filterBySport(got, run)).filter((a) => !sameDay || a.date.slice(0, 10) === date)); setState('ok')
      } catch (x) { setErr(x instanceof Error ? x.message : String(x)); setState('ok') }
    })()
  }, [open, date, run, all, sameDay])

  const whole = (a: StravaActivity) => resultOf(a.distanceM, a.movingS)
  const choose = async (a: StravaActivity) => {
    if (!interval) {
      // corsa non a intervalli: i giri (di solito uno per km) diventano gli split dell'allenamento; se non si leggono, restano i totali
      let splits: Split[] | undefined
      if (run && (!sameDay || isRunSport(a.sport))) { setBusy(true); try { splits = splitsOf(await activityLaps(a.id)) } catch { /* solo totali */ } finally { setBusy(false) } }
      onPick({ ...whole(a), ...(splits ? { splits } : {}), activity: a }); onClose(); return
    }
    setSel(a); setBusy(true); setErr('')
    try { const l = await activityLaps(a.id); setLaps(l); setAssign(autoPhases(l)) } catch (x) { setErr(x instanceof Error ? x.message : String(x)); setSel(null) }
    finally { setBusy(false) }
  }

  return (
    <Sheet open={open} onClose={onClose} zIndex={70} title={sel ? sel.name || t('Attività') : t('Attività Strava del giorno')}>
      <div className="space-y-3 px-5 pb-4" data-testid="strava-picker">
        {state === 'load' && <p className="flex items-center gap-2 text-sm text-on-surface-variant"><Loader2 size={16} className="animate-spin" />{t('Cerco le attività…')}</p>}
        {state === 'off' && <Notice kind="warn">{t('Strava non è collegato: collegalo dal Profilo.')}</Notice>}
        {err && <Notice kind="warn">{err}</Notice>}
        {state === 'ok' && !sel && interval && acts.length > 0 && (
          <div className="grid grid-cols-2 gap-2" role="group" aria-label={t('Come collegare le attività')}>
            <button type="button" className={`chip justify-center ${mode === 'laps' ? 'chip-selected' : ''}`} aria-pressed={mode === 'laps'} onClick={() => setMode('laps')}>{t('Una attività, giri per fase')}</button>
            <button type="button" className={`chip justify-center ${mode === 'phases' ? 'chip-selected' : ''}`} aria-pressed={mode === 'phases'} onClick={() => setMode('phases')}>{t('Un’attività per fase')}</button>
          </div>
        )}
        {state === 'ok' && !sel && interval && mode === 'phases' && acts.length > 0 && (
          <div className="space-y-2" data-testid="strava-by-phase">
            <p className="text-sm text-on-surface-variant">{t('Scegli l’attività di ogni fase (lascia vuote quelle che non hai registrato).')}</p>
            {(['warmup', 'main', 'cooldown'] as const).map((ph) => (
              <SelectField key={ph} label={ph === 'warmup' ? t('Warm up') : ph === 'main' ? t('Main set') : t('Cool down')} value={byPhase[ph] ?? ''} onChange={(ev) => setByPhase({ ...byPhase, [ph]: ev.target.value ? Number(ev.target.value) : undefined })}>
                <option value="">—</option>
                {acts.map((a) => <option key={a.id} value={a.id}>{`${DOT[matchLevel(a, date, plan?.phases[ph])]}${a.name || t('Attività')} · ${when(a.date)} · ${km(a.distanceM)} km`}</option>)}
              </SelectField>
            ))}
            <button type="button" className="btn btn-filled w-full" disabled={busy || !Object.values(byPhase).some(Boolean)} onClick={async () => {
              const chosen: Partial<Record<Phase, StravaActivity>> = {}
              for (const ph of ['warmup', 'main', 'cooldown'] as const) { const a = acts.find((x) => x.id === byPhase[ph]); if (a) chosen[ph] = a }
              const r = combineActivities(chosen)
              setBusy(true)
              for (const ph of ['warmup', 'main', 'cooldown'] as const) {
                const a = chosen[ph]; const res = r.phases[ph]
                if (!a || !res) continue
                try { const sp = splitsOf(await activityLaps(a.id)); if (sp) res.splits = sp } catch { /* solo totali */ }
              }
              setBusy(false)
              onPick({ ...r.total, phases: r.phases }); onClose()
            }}>{t('Usa le attività scelte')}</button>
          </div>
        )}
        {state === 'ok' && !sel && !(interval && mode === 'phases' && acts.length > 0) && (
          acts.length === 0 && !err
            ? <p className="text-sm text-on-surface-variant">{sameDay ? t('Nessuna attività Strava in questo giorno.') : run || all ? t('Nessuna attività Strava vicino a questa data.') : t('Nessuna attività Strava (non di corsa) vicino a questa data.')}</p>
            : <ul className="space-y-2">
                {acts.map((a) => {
                  const m = matchLevel(a, date, plan?.km)
                  return (
                    <li key={a.id}>
                      <button type="button" className="card w-full p-3 text-left" onClick={() => void choose(a)} disabled={busy} data-match={m}>
                        <p className="flex items-center justify-between gap-2"><span className={`min-w-0 truncate font-bold ${TONE[m]}`}>{a.name || t('Attività')}</span><StravaBadge label={false} /></p>
                        <p className="text-xs text-on-surface-variant">{when(a.date)} · {a.distanceM ? <span className={`font-semibold ${TONE[m]}`}>{km(a.distanceM)} km</span> : null}{[a.movingS ? `${Math.round(a.movingS / 60)}'` : '', paceOf(a.distanceM, a.movingS) ?? ''].filter(Boolean).map((x) => ` · ${x}`).join('')}</p>
                      </button>
                    </li>
                  )
                })}
              </ul>
        )}
        {sel && (
          <div className="space-y-3">
            <p className="text-sm text-on-surface-variant">{t('Assegna ogni giro a una fase: i totali di ogni fase finiscono nel feedback.')}</p>
            <ul className="space-y-2">
              {laps.map((l, i) => (
                <li key={l.i} className="flex items-center justify-between gap-2 rounded-xl bg-surface-container-high p-2">
                  <span className="min-w-0 text-sm"><b>{l.i}</b> · {l.distanceM ? `${km(l.distanceM)} km` : '—'} · {l.movingS ? `${Math.round(l.movingS / 60)}'` : ''} · {paceOf(l.distanceM, l.movingS) ?? ''}</span>
                  <select className="input !w-auto !py-1 text-sm" aria-label={`${t('Giro')} ${l.i}`} value={assign[i]} onChange={(ev) => setAssign(assign.map((x, j) => (j === i ? (ev.target.value as LapPhase) : x)))}>
                    {phaseOpts().map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
                  </select>
                </li>
              ))}
            </ul>
            <button type="button" className="btn btn-filled w-full" onClick={() => { onPick({ ...whole(sel), phases: phaseResults(laps, assign) }); onClose() }}>{t('Usa le fasi scelte')}</button>
            <button type="button" className="btn btn-tonal w-full" onClick={() => { const sp = splitsOf(laps); onPick({ ...whole(sel), ...(sp ? { splits: sp } : {}) }); onClose() }}>{t('Usa solo i totali dell’attività')}</button>
          </div>
        )}
        {state === 'ok' && !sel && acts.length > 0 && <p className="text-xs text-on-surface-variant"><span className="font-semibold text-success">{t('Verde')}</span>: {t('stessa data e distanza simile')} · <span className="font-semibold text-warning">{t('Giallo')}</span>: {t('distanza simile ma un altro giorno')}</p>}
        <p className="flex items-center gap-1.5 text-xs text-on-surface-variant"><StravaLogo className="h-4" />{run ? t('Dati forniti da Strava. Nel piano entrano solo distanza, durata, passo e tempi dei giri.') : t('Dati forniti da Strava. Nel piano entra solo la durata.')}</p>
      </div>
    </Sheet>
  )
}
