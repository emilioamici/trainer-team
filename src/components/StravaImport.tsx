import { useRef, useState } from 'react'
import { t } from '../i18n'
import { DISCIPLINES, DISCIPLINE_ORDER } from '../lib/disciplines'
import { fmtLong } from '../lib/dates'
import { disciplineFor, isRunSport } from '../lib/stravaMap'
import type { Discipline, WorkoutFeedback } from '../types'
import { StravaBadge } from './StravaBadge'
import { StravaPicker, type StravaPick } from './StravaPicker'
import { Field, Sheet } from './ui'

export interface StravaImported { title: string; discipline: Discipline; feedback: WorkoutFeedback }

/** Dati dell'attività Strava → feedback di un allenamento libero: per le attività che non sono corse resta solo la durata. */
export const importedFeedback = (p: StravaPick): WorkoutFeedback => {
  const run = !p.activity || isRunSport(p.activity.sport)
  return {
    strava: true,
    durationMin: p.durationMin,
    ...(run ? { distanceKm: p.distanceKm, avgPace: p.avgPace, ...(p.splits ? { splits: p.splits } : {}) } : {}),
    loggedAt: '',
  }
}

/** Atleta, giorno senza nulla nel piano: sceglie un'attività Strava di quel giorno, ne conferma nome e tipo e la aggiunge come allenamento svolto. */
export function StravaImportSheet({ date, onClose, onImport }: { date: string | null; onClose: () => void; onImport: (x: StravaImported) => void }) {
  const [pick, setPick] = useState<StravaPick | null>(null)
  const picked = useRef(false)
  const [title, setTitle] = useState('')
  const [discipline, setDiscipline] = useState<Discipline>('fondo_lento')
  const close = () => { picked.current = false; setPick(null); onClose() }

  return (
    <>
      <StravaPicker open={!!date && !pick} date={date ?? ''} interval={false} run all sameDay
        onClose={() => { if (!picked.current) close() }}
        onPick={(p) => {
          picked.current = true
          setPick(p)
          setTitle(p.activity?.name.trim() || t('Allenamento da Strava'))
          setDiscipline(disciplineFor(p.activity?.sport ?? ''))
        }} />
      <Sheet open={!!date && !!pick} onClose={close} title={t('Aggiungi l’allenamento')}>
        {pick && date && (
          <div className="space-y-4 pb-2" data-testid="strava-import">
            <p className="text-sm text-muted">{t('Il piano non prevedeva nulla per {date}: l’attività entra come allenamento svolto, visibile al coach.', { date: fmtLong(date) })}</p>
            <p className="text-xs text-muted"><StravaBadge /> {[pick.distanceKm && (!pick.activity || isRunSport(pick.activity.sport)) ? `${pick.distanceKm} km` : '', pick.durationMin ? `${pick.durationMin}'` : '', pick.activity && isRunSport(pick.activity.sport) ? pick.avgPace ?? '' : ''].filter(Boolean).join(' · ')}</p>
            <Field label={t('Titolo')}>
              <input className="input" value={title} aria-label={t('Titolo')} onChange={(e) => setTitle(e.target.value)} />
            </Field>
            <Field label={t('Disciplina')}>
              <select className="input" value={discipline} aria-label={t('Disciplina')} onChange={(e) => setDiscipline(e.target.value as Discipline)}>
                {DISCIPLINE_ORDER.map((d) => <option key={d} value={d}>{t(DISCIPLINES[d].label)}</option>)}
              </select>
            </Field>
            <div className="flex gap-2">
              <button type="button" className="btn btn-soft flex-1" onClick={close}>{t('Annulla')}</button>
              <button type="button" className="btn btn-primary flex-1" disabled={!title.trim()} onClick={() => { onImport({ title: title.trim(), discipline, feedback: importedFeedback(pick) }); close() }}>{t('Aggiungi')}</button>
            </div>
          </div>
        )}
      </Sheet>
    </>
  )
}
