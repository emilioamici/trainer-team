import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { t } from '../i18n'
import { autoPhases, paceOf, phaseResults, resultOf, type LapPhase, type StravaActivity, type StravaLap } from '../lib/stravaMap'
import { activityLaps, listActivities, stravaStatus } from '../services/stravaService'
import type { PhaseResult } from '../types'
import { Notice, Sheet } from './ui'

export interface StravaPick { distanceKm?: number; durationMin?: number; avgPace?: string; phases?: Partial<Record<'warmup' | 'main' | 'cooldown', PhaseResult>> }

const phaseOpts = (): { v: LapPhase; label: string }[] => [
  { v: 'warmup', label: t('Warm up') }, { v: 'main', label: t('Main set') }, { v: 'cooldown', label: t('Cool down') }, { v: 'skip', label: t('Escludi') },
]
const km = (m: number) => (m / 1000).toFixed(m >= 10000 ? 1 : 2)

/** Atleta: sceglie un'attività Strava del giorno e ne porta i risultati nel feedback; per le corse a intervalli può assegnare i giri alle fasi. */
export function StravaPicker({ open, date, interval, onClose, onPick }: { open: boolean; date: string; interval: boolean; onClose: () => void; onPick: (p: StravaPick) => void }) {
  const [state, setState] = useState<'load' | 'off' | 'ok'>('load')
  const [acts, setActs] = useState<StravaActivity[]>([])
  const [err, setErr] = useState('')
  const [sel, setSel] = useState<StravaActivity | null>(null)
  const [laps, setLaps] = useState<StravaLap[]>([])
  const [assign, setAssign] = useState<LapPhase[]>([])
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setErr(''); setSel(null); setLaps([]); setState('load')
    void (async () => {
      try {
        if (!(await stravaStatus()).connected) { setState('off'); return }
        setActs(await listActivities(date)); setState('ok')
      } catch (x) { setErr(x instanceof Error ? x.message : String(x)); setState('ok') }
    })()
  }, [open, date])

  const whole = (a: StravaActivity) => resultOf(a.distanceM, a.movingS)
  const choose = async (a: StravaActivity) => {
    if (!interval) { onPick(whole(a)); onClose(); return }
    setSel(a); setBusy(true); setErr('')
    try { const l = await activityLaps(a.id); setLaps(l); setAssign(autoPhases(l)) } catch (x) { setErr(x instanceof Error ? x.message : String(x)); setSel(null) }
    finally { setBusy(false) }
  }

  return (
    <Sheet open={open} onClose={onClose} zIndex={70} title={sel ? sel.name || t('Attività') : t('Attività Strava del giorno')}>
      <div className="space-y-3 px-5 pb-4" data-testid="strava-picker">
        {state === 'load' && <p className="flex items-center gap-2 text-sm text-muted"><Loader2 size={16} className="animate-spin" />{t('Cerco le attività…')}</p>}
        {state === 'off' && <Notice kind="warn">{t('Strava non è collegato: collegalo dal Profilo.')}</Notice>}
        {err && <Notice kind="warn">{err}</Notice>}
        {state === 'ok' && !sel && (
          acts.length === 0 && !err
            ? <p className="text-sm text-muted">{t('Nessuna attività Strava vicino a questa data.')}</p>
            : <ul className="space-y-2">
                {acts.map((a) => (
                  <li key={a.id}>
                    <button type="button" className="card w-full p-3 text-left" onClick={() => void choose(a)} disabled={busy}>
                      <p className="font-semibold">{a.name || t('Attività')}</p>
                      <p className="text-xs text-muted">{[a.date.replace('T', ' '), a.distanceM ? `${km(a.distanceM)} km` : '', a.movingS ? `${Math.round(a.movingS / 60)}'` : '', paceOf(a.distanceM, a.movingS) ?? ''].filter(Boolean).join(' · ')}</p>
                    </button>
                  </li>
                ))}
              </ul>
        )}
        {sel && (
          <div className="space-y-3">
            <p className="text-sm text-muted">{t('Assegna ogni giro a una fase: i totali di ogni fase finiscono nel feedback.')}</p>
            <ul className="space-y-2">
              {laps.map((l, i) => (
                <li key={l.i} className="flex items-center justify-between gap-2 rounded-xl bg-bg p-2">
                  <span className="min-w-0 text-sm"><b>{l.i}</b> · {l.distanceM ? `${km(l.distanceM)} km` : '—'} · {l.movingS ? `${Math.round(l.movingS / 60)}'` : ''} · {paceOf(l.distanceM, l.movingS) ?? ''}</span>
                  <select className="input !w-auto !py-1 text-sm" aria-label={`${t('Giro')} ${l.i}`} value={assign[i]} onChange={(ev) => setAssign(assign.map((x, j) => (j === i ? (ev.target.value as LapPhase) : x)))}>
                    {phaseOpts().map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
                  </select>
                </li>
              ))}
            </ul>
            <button type="button" className="btn btn-primary w-full" onClick={() => { onPick({ ...whole(sel), phases: phaseResults(laps, assign) }); onClose() }}>{t('Usa le fasi scelte')}</button>
            <button type="button" className="btn btn-soft w-full" onClick={() => { onPick(whole(sel)); onClose() }}>{t('Usa solo i totali dell’attività')}</button>
          </div>
        )}
        <p className="text-xs text-muted">{t('Dati forniti da Strava. Nel piano entrano solo distanza, durata e passo.')}</p>
      </div>
    </Sheet>
  )
}
