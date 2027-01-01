import { useState } from 'react'
import { Flag, Dumbbell } from 'lucide-react'
import { t } from '../i18n'
import { GOAL_KINDS } from '../lib/disciplines'
import { parseTarget } from '../lib/db'
import type { WorkoutSession } from '../types'
import { SelectField, Sheet, TextArea, TextField } from './ui'

/** «+»: allenamento o obiettivo? (l'atleta senza permesso di modifica vede solo l'obiettivo, e allora si salta la scelta) */
export function AddChoiceSheet({ open, onClose, onWorkout, onGoal }: { open: boolean; onClose: () => void; onWorkout: () => void; onGoal: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title={t('Cosa vuoi aggiungere?')}>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" className="card flex flex-col items-center gap-2 p-5 text-title-small text-on-surface" onClick={() => { onClose(); onWorkout() }}><Dumbbell size={24} className="text-primary" />{t('Allenamento')}</button>
        <button type="button" className="card flex flex-col items-center gap-2 p-5 text-title-small text-on-surface" onClick={() => { onClose(); onGoal() }}><Flag size={24} className="text-primary" />{t('Obiettivo')}</button>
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
      <SelectField label={t('Tipo di obiettivo')} value={s.discipline} onChange={(e) => setS({ ...s, discipline: e.target.value as WorkoutSession['discipline'] })}>
        {GOAL_KINDS.map((k) => <option key={k.id} value={k.id}>{t(k.label)}</option>)}
      </SelectField>
      <TextField label={t('Nome della gara')} value={s.title} placeholder={t('es. Maratona di Roma')} onChange={(e) => setS({ ...s, title: e.target.value })} />
      <TextField type="date" label={t('Data')} value={s.date} onChange={(e) => e.target.value && setS({ ...s, date: e.target.value })} />
      <div className="grid grid-cols-2 gap-3">
        <TextField label={t('Distanza')} value={s.target?.distance ?? ''} placeholder="42.2 km" onChange={(e) => setS({ ...s, target: { ...s.target, distance: e.target.value } })} />
        <TextField label={t('Tempo obiettivo')} value={s.target?.duration ?? ''} placeholder="3:30:00" onChange={(e) => setS({ ...s, target: { ...s.target, duration: e.target.value } })} />
      </div>
      <TextArea label={t('Note')} value={s.coachNotes} onChange={(e) => setS({ ...s, coachNotes: e.target.value })} />
      <div className="flex gap-2 pt-1">
        <button type="button" className="btn btn-tonal flex-1" onClick={onClose}>{t('Annulla')}</button>
        <button type="button" className="btn btn-filled flex-1" disabled={!valid} onClick={() => {
          onSave({ ...s, title: s.title.trim(), blocks: [], target: parseTarget(s.target), sheetSlots: undefined })
          onClose()
        }}>{t('Salva')}</button>
      </div>
    </div>
  )
}
