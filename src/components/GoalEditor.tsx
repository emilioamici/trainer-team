import { useState } from 'react'
import { Flag, Dumbbell } from 'lucide-react'
import { t } from '../i18n'
import { GOAL_KINDS } from '../lib/disciplines'
import { parseTarget } from '../lib/db'
import type { WorkoutSession } from '../types'
import { Field, Sheet } from './ui'

/** «+»: allenamento o obiettivo? (l'atleta senza permesso di modifica vede solo l'obiettivo, e allora si salta la scelta) */
export function AddChoiceSheet({ open, onClose, onWorkout, onGoal }: { open: boolean; onClose: () => void; onWorkout: () => void; onGoal: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title={t('Cosa vuoi aggiungere?')}>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="card flex flex-col items-center gap-2 p-4 font-bold" onClick={() => { onClose(); onWorkout() }}><Dumbbell size={22} className="text-brand" />{t('Allenamento')}</button>
        <button type="button" className="card flex flex-col items-center gap-2 p-4 font-bold" onClick={() => { onClose(); onGoal() }}><Flag size={22} className="text-brand" />{t('Obiettivo')}</button>
      </div>
    </Sheet>
  )
}

/** Nuovo obiettivo o modifica: tipo (per ora solo gara), nome, giorno, distanza e tempo obiettivo, note. */
export function GoalEditor({ initial, onClose, onSave }: { initial: WorkoutSession | null; onClose: () => void; onSave: (s: WorkoutSession) => void }) {
  return (
    <Sheet open={!!initial} onClose={onClose} title={initial?.title ? t('Modifica obiettivo') : t('Nuovo obiettivo')}>
      {initial && <GoalForm key={initial.id} initial={initial} onClose={onClose} onSave={onSave} />}
    </Sheet>
  )
}

function GoalForm({ initial, onClose, onSave }: { initial: WorkoutSession; onClose: () => void; onSave: (s: WorkoutSession) => void }) {
  const [s, setS] = useState(initial)
  const valid = s.title.trim().length > 0
  return (
    <div className="space-y-4 pb-2" data-testid="goal-editor">
      <Field label={t('Tipo di obiettivo')}>
        <select className="input" value={s.discipline} aria-label={t('Tipo di obiettivo')} onChange={(e) => setS({ ...s, discipline: e.target.value as WorkoutSession['discipline'] })}>
          {GOAL_KINDS.map((k) => <option key={k.id} value={k.id}>{t(k.label)}</option>)}
        </select>
      </Field>
      <Field label={t('Nome della gara')}>
        <input className="input" value={s.title} placeholder={t('es. Maratona di Roma')} aria-label={t('Nome della gara')} onChange={(e) => setS({ ...s, title: e.target.value })} />
      </Field>
      <Field label={t('Data')}>
        <input type="date" className="input" value={s.date} aria-label={t('Data')} onChange={(e) => e.target.value && setS({ ...s, date: e.target.value })} />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label={t('Distanza')}>
          <input className="input" value={s.target?.distance ?? ''} placeholder="42.2 km" aria-label={t('Distanza')} onChange={(e) => setS({ ...s, target: { ...s.target, distance: e.target.value } })} />
        </Field>
        <Field label={t('Tempo obiettivo')}>
          <input className="input" value={s.target?.duration ?? ''} placeholder="3:30:00" aria-label={t('Tempo obiettivo')} onChange={(e) => setS({ ...s, target: { ...s.target, duration: e.target.value } })} />
        </Field>
      </div>
      <Field label={t('Note')}>
        <textarea className="input min-h-20" value={s.coachNotes} aria-label={t('Note')} onChange={(e) => setS({ ...s, coachNotes: e.target.value })} />
      </Field>
      <div className="flex gap-2 pt-1">
        <button type="button" className="btn btn-soft flex-1" onClick={onClose}>{t('Annulla')}</button>
        <button type="button" className="btn btn-primary flex-1" disabled={!valid} onClick={() => {
          onSave({ ...s, title: s.title.trim(), blocks: [], target: parseTarget(s.target), sheet: undefined })
          onClose()
        }}>{t('Salva')}</button>
      </div>
    </div>
  )
}
