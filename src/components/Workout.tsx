import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, CirclePlus, Copy, Dumbbell, Flag, Send, Upload, Link2, Link2Off, MessageSquare, Pencil, Timer, Trash2, X } from 'lucide-react'
import { T, t } from '../i18n'
import { DISCIPLINES, DISCIPLINE_ORDER, FEELS, PHASES, PHASE_ORDER, STATUS_BADGE, STATUS_LABEL } from '../lib/disciplines'
import { fmtLong } from '../lib/dates'
import { parseNum } from '../lib/files'
import { uid } from '../lib/ids'
import { groupBlocks } from '../lib/timer'
import { parseWorkoutText } from '../lib/workoutText'
import { activityToFeedback, fmtPace, parseActivityFile } from '../lib/activityFile'
import { compareToPlan } from '../lib/loadStats'
import { fmtDuration, goalDelta, goalPace, parseDuration, raceResults, STANDARD_DISTANCES } from '../lib/races'
import { EXERCISE_CATEGORIES, searchExercises, type ExerciseCategory, type ExerciseItem } from '../lib/exercises'
import type { PainEntry, SessionStatus, WorkoutBlock, WorkoutFeedback, WorkoutSession } from '../types'
import { Badge, Confirm, Field, Segmented, Sheet, Toggle } from './ui'

// ---------- visualizzazione ----------
const detailPills = (b: WorkoutBlock): string[] => {
  const out: string[] = []
  if (b.sets && b.reps) out.push(`${b.sets} × ${b.reps}`)
  else if (b.sets) out.push(t('{n} serie', { n: b.sets }))
  else if (b.reps) out.push(t('{n} rip.', { n: b.reps }))
  if (b.load) out.push(b.load)
  if (b.rest) out.push(t('Rec {v}', { v: b.rest }))
  if (b.duration) out.push(b.duration)
  return out
}

function BlockItem({ b, tag }: { b: WorkoutBlock; tag?: string }) {
  return (
    <div className="rounded-lg bg-bg p-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold">
          {tag && <span className="mr-1.5 rounded-md bg-brand/15 px-1.5 py-0.5 text-[11px] font-bold text-brand">{tag}</span>}
          {b.title || t('Senza titolo')}
        </p>
        {b.equipment && (
          <span className="shrink-0 rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-muted">
            {b.equipment}
          </span>
        )}
      </div>
      {detailPills(b).length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {detailPills(b).map((p, i) => (
            <span key={i} className="rounded-full border border-line bg-surface px-2 py-0.5 text-xs font-semibold">
              {p}
            </span>
          ))}
        </div>
      )}
      {b.notes && <p className="mt-1.5 text-xs text-muted whitespace-pre-wrap">{b.notes}</p>}
    </div>
  )
}

export function BlockList({ blocks }: { blocks: WorkoutBlock[] }) {
  return (
    <div className="space-y-2">
      {PHASE_ORDER.map((ph) => {
        const list = blocks.filter((b) => b.phase === ph)
        if (!list.length) return null
        return (
          <div key={ph}>
            <p className="label">{t(PHASES[ph])}</p>
            <ul className="space-y-2">
              {groupBlocks(list).map((g, gi) =>
                g.length === 1 ? (
                  <li key={g[0].id}><BlockItem b={g[0]} /></li>
                ) : (
                  <li key={g[0].id} data-testid="superset" className="space-y-1.5 rounded-lg border border-brand/40 p-1.5">
                    <p className="flex items-center gap-1 px-1.5 pt-0.5 text-[11px] font-bold uppercase tracking-wide text-brand">
                      <Link2 size={12} />{t('Superset')} {String.fromCharCode(65 + (gi % 26))}
                    </p>
                    {g.map((b, i) => <BlockItem key={b.id} b={b} tag={`${String.fromCharCode(65 + (gi % 26))}${i + 1}`} />)}
                  </li>
                ),
              )}
            </ul>
          </div>
        )
      })}
    </div>
  )
}

export function FeedbackSummary({ fb, status }: { fb: WorkoutFeedback | null; status: SessionStatus }) {
  if (status === 'planned') return null
  const feel = FEELS.find((f) => f.id === fb?.feel)
  const bits = [
    fb?.durationMin ? `${fb.durationMin}'` : '',
    fb?.distanceKm ? `${fb.distanceKm} km` : '',
    fb?.avgPace ? `${fb.avgPace} /km` : '',
    fb?.rpe ? `RPE ${fb.rpe}/10` : '',
  ].filter(Boolean)
  return (
    <div className="rounded-lg bg-inc/10 p-2.5 text-sm">
      <p className="flex items-center gap-2 font-semibold">
        <Badge className={STATUS_BADGE[status]}>{t(STATUS_LABEL[status])}</Badge>
        {feel && (
          <span title={t(feel.label)}>
            {feel.emoji} <span className="text-xs text-muted">{t(feel.label)}</span>
          </span>
        )}
      </p>
      {bits.length > 0 && <p className="mt-1.5 text-muted">{bits.join(' · ')}</p>}
      {fb?.comment && (
        <p className="mt-1.5 flex gap-1.5">
          <MessageSquare size={14} className="mt-0.5 shrink-0 text-muted" />
          {fb.comment}
        </p>
      )}
      {!!fb?.pain?.length && (
        <p className="mt-1.5 flex flex-wrap items-center gap-1 text-xs">
          <span className="font-semibold text-exp">{t('Fastidi')}:</span>
          {fb.pain.map((p) => <span key={p.zone} className="rounded-md bg-exp/10 px-1.5 py-0.5 font-semibold text-exp">{p.zone} {p.level}/10</span>)}
        </p>
      )}
    </div>
  )
}

const fmtDelta = (d: number) => `${d > 0 ? '+' : ''}${d}"`

/** Risultato dall'attività: previsto/fatto, ritmo per ripetuta, battiti, dislivello e parziali. */
export function ResultBox({ s }: { s: WorkoutSession }) {
  const f = s.feedback
  if (!f || s.status === 'planned') return null
  const cmp = compareToPlan(s)
  const extra = [f.avgHr ? `${f.avgHr} bpm` : '', f.maxHr ? `max ${f.maxHr}` : '', f.cadence ? `${f.cadence} spm` : '', f.elevGain ? `D+ ${f.elevGain} m` : ''].filter(Boolean)
  const rr = s.race ? raceResults([s])[0] : undefined
  if (!cmp && !extra.length && !f.laps?.length && !rr) return null
  const gd = rr ? goalDelta(rr) : null
  return (
    <div className="space-y-1.5 rounded-lg border border-line bg-surface p-2.5 text-sm" data-testid="result-box">
      <p className="label !mb-0">{t('Risultato')}</p>
      {rr && (
        <p className="font-semibold" data-testid="race-result">
          <Flag size={13} className="mr-1 inline text-brand" />{rr.label} · {fmtDuration(rr.timeSec)} · {fmtPace(rr.paceSec)} /km
          {gd !== null && <span className={`ml-1 text-xs ${gd <= 0 ? 'text-inc' : 'text-warn'}`}>({t('obiettivo')} {fmtDuration(s.race!.goalSec!)}: {gd <= 0 ? '−' : '+'}{fmtDuration(Math.abs(gd))})</span>}
        </p>
      )}
      {!rr && s.race?.goalSec && <p className="text-muted">{t('Obiettivo')} {fmtDuration(s.race.goalSec)} · {goalPace(s)}</p>}
      {cmp && cmp.plannedKm > 0 && (
        <p className="font-semibold">
          {t('Previsto')} {cmp.plannedKm} km{cmp.actualKm ? <> · {t('Fatto')} {cmp.actualKm} km <span className={`text-xs ${cmp.actualKm >= cmp.plannedKm ? 'text-inc' : 'text-warn'}`}>({cmp.actualKm >= cmp.plannedKm ? '+' : ''}{Math.round((cmp.actualKm - cmp.plannedKm) * 10) / 10})</span></> : null}
        </p>
      )}
      {extra.length > 0 && <p className="text-muted">{extra.join(' · ')}</p>}
      {cmp && cmp.rows.length > 0 && (
        <table className="w-full text-xs" aria-label={t('Ripetute: ritmo previsto e reale')}>
          <thead><tr className="text-left text-muted"><th className="font-semibold">{t('Ripetuta')}</th><th className="font-semibold">{t('Previsto')}</th><th className="font-semibold">{t('Reale')}</th><th className="text-right font-semibold">{t('Scarto')}</th></tr></thead>
          <tbody>
            {cmp.rows.map((r, i) => (
              <tr key={i} className="border-t border-line/60">
                <td className="py-0.5">{r.label}</td><td>{fmtPace(r.target ?? 0)}</td><td>{fmtPace(r.actual)}</td>
                <td className={`text-right font-semibold ${(r.delta ?? 0) <= 0 ? 'text-inc' : 'text-warn'}`}>{fmtDelta(r.delta ?? 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {!!f.laps?.length && (
        <details className="text-xs">
          <summary className="cursor-pointer font-semibold text-brand">{t('Parziali ({n})', { n: f.laps.length })}</summary>
          <ul className="mt-1 space-y-0.5">
            {f.laps.map((l, i) => <li key={i} className="flex justify-between"><span>{i + 1}. {l.d >= 1000 ? `${Math.round(l.d / 10) / 100} km` : `${l.d} m`}</span><span>{fmtPace(l.t / (l.d / 1000))} /km{l.hr ? ` · ${l.hr} bpm` : ''}</span></li>)}
          </ul>
        </details>
      )}
    </div>
  )
}

/** Filo di commenti coach ⇄ atleta sulla seduta. */
export function CommentThread({ s, canPost, onPost }: { s: WorkoutSession; canPost: boolean; onPost: (text: string) => void }) {
  const [text, setText] = useState('')
  const list = s.comments ?? []
  if (!list.length && !canPost) return null
  const send = () => { const v = text.trim(); if (!v) return; onPost(v); setText('') }
  return (
    <div className="space-y-1.5" data-testid="comments">
      <p className="label !mb-0">{t('Commenti')}</p>
      {list.map((c) => (
        <div key={c.id} className={`rounded-lg p-2 text-sm ${c.by === 'coach' ? 'bg-brand/10' : 'bg-bg'}`}>
          <p className="text-[11px] font-semibold text-muted">{c.by === 'coach' ? t('Coach') : t('Atleta')}{c.name ? ` · ${c.name}` : ''} · {new Date(c.at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
          <p className="whitespace-pre-wrap">{c.text}</p>
        </div>
      ))}
      {canPost && (
        <div className="flex gap-2">
          <input className="input min-w-0 flex-1" value={text} aria-label={t('Scrivi un commento')} placeholder={t('Scrivi un commento…')} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); send() } }} />
          <button type="button" className="btn btn-primary shrink-0" disabled={!text.trim()} onClick={send} aria-label={t('Invia commento')}><Send size={16} /></button>
        </div>
      )}
    </div>
  )
}

export function WorkoutRow({
  s,
  onClick,
}: {
  s: WorkoutSession
  onClick: () => void
}) {
  const d = DISCIPLINES[s.discipline]
  const Icon = d.icon

  return (
    <button onClick={onClick} className="card flex w-full items-center gap-2 p-2.5 text-left transition-transform active:scale-[0.98]">
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${d.badge}`}>
        <Icon size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{s.title || t('Senza titolo')}</span>
        <span className="flex items-center gap-2 truncate text-xs text-muted">
          <span>{t(d.label)}</span>
          {s.race && <span className="inline-flex items-center gap-0.5 font-semibold text-brand"><Flag size={12} />{t('Gara')} {s.race.distanceKm} km</span>}
        </span>
      </span>
      {s.status !== 'planned' && (
        <Badge className={STATUS_BADGE[s.status]}>
          {s.status === 'done' ? <Check size={12} /> : s.status === 'skipped' ? <X size={12} /> : null}
          {t(STATUS_LABEL[s.status])}
        </Badge>
      )}
    </button>
  )
}

// ---------- dettaglio ----------
interface DetailProps {
  s: WorkoutSession | null
  onClose: () => void
  canEdit: boolean
  canLog: boolean
  onEdit: (s: WorkoutSession) => void
  onFeedback: (s: WorkoutSession) => void
  onDuplicate: (s: WorkoutSession) => void
  onDelete: (s: WorkoutSession) => void
  onStartTimer?: (s: WorkoutSession) => void
  onComment?: (s: WorkoutSession, text: string) => void
}

export function WorkoutDetail({
  s,
  onClose,
  canEdit,
  canLog,
  onEdit,
  onFeedback,
  onDuplicate,
  onDelete,
  onStartTimer,
  onComment,
}: DetailProps) {
  const [ask, setAsk] = useState(false)
  const d = s ? DISCIPLINES[s.discipline] : null
  const Icon = d?.icon

  return (
    <>
      <Sheet
        open={!!s}
        onClose={onClose}
        title={s?.title || t('Allenamento')}
        footer={
          s && (canLog || (onStartTimer && s.blocks.length > 0)) && (
            <div className="flex gap-2">
              {onStartTimer && s.blocks.length > 0 && (
                <button className="btn btn-soft flex-1 !py-2" onClick={() => onStartTimer(s)}>
                  <Timer size={18} />{t('Avvia timer')}
                </button>
              )}
              {canLog && (
                <button className="btn btn-primary flex-[2] !py-2" onClick={() => onFeedback(s)}>
                  <Check size={18} />
                  {s.status === 'planned' ? t('Completa') : t('Modifica feedback')}
                </button>
              )}
            </div>
          )
        }
      >
        {s && d && Icon && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className={d.badge}>
                <Icon size={12} />
                {t(d.label)}
              </Badge>
              <span className="text-xs text-muted">{fmtLong(s.date)}</span>
            </div>


            {s.coachNotes && (
              <p className="rounded-lg bg-brand/10 p-2.5 text-sm">
                <span className="font-semibold text-brand">{t('Note del coach')}: </span>
                {s.coachNotes}
              </p>
            )}

            {s.blocks.length ? (
              <BlockList blocks={s.blocks} />
            ) : (
              <p className="text-sm text-muted">{t('Nessun blocco: aggiungili con Modifica.')}</p>
            )}

            <FeedbackSummary fb={s.feedback} status={s.status} />
            <ResultBox s={s} />
            <CommentThread s={s} canPost={canEdit || canLog} onPost={(text) => onComment?.(s, text)} />

            {canEdit && (
              <div className="flex gap-2">
                <button className="btn btn-soft flex-1" onClick={() => onEdit(s)}>
                  <Pencil size={16} />
                  {t('Modifica')}
                </button>
                <button className="btn btn-soft flex-1" onClick={() => onDuplicate(s)}>
                  <Copy size={16} />
                  {t('Duplica')}
                </button>
                <button className="btn btn-danger" onClick={() => setAsk(true)} aria-label={t('Elimina')}>
                  <Trash2 size={16} />
                </button>
              </div>
            )}
          </div>
        )}
      </Sheet>
      <Confirm
        open={ask}
        title={t('Eliminare l’allenamento?')}
        text={t('L’allenamento sparirà dal piano e dai dispositivi collegati.')}
        confirmLabel={t('Elimina')}
        onConfirm={() => s && onDelete(s)}
        onClose={() => setAsk(false)}
      />
    </>
  )
}

// ---------- Selettore esercizi da catalogo FIT ----------
export function ExercisePickerSheet({
  open,
  onClose,
  onSelect,
}: {
  open: boolean
  onClose: () => void
  onSelect: (item: ExerciseItem) => void
}) {
  const [cat, setCat] = useState<ExerciseCategory | 'all'>('all')
  const [q, setQ] = useState('')

  useEffect(() => {
    if (open) {
      setQ('')
      setCat('all')
    }
  }, [open])

  const list = searchExercises(q, cat)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('Libreria esercizi FIT')}
      zIndex={60}
      headerExtra={
        <div className="space-y-2">
          <div className="relative">
            <input
              className="input !pr-9"
              placeholder={t('Cerca esercizio (es. Squat, Palla medica, Scaletta...)')}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            {q && (
              <button
                type="button"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted hover:text-ink active:scale-90"
                onClick={() => setQ('')}
                aria-label={t('Cancella')}
              >
                <X size={16} />
              </button>
            )}
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
            <button
              type="button"
              className={`chip whitespace-nowrap !py-1.5 !text-xs ${cat === 'all' ? 'chip-on' : ''}`}
              onClick={() => setCat('all')}
            >
              {t('Tutti')}
            </button>
            {EXERCISE_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`chip whitespace-nowrap !py-1.5 !text-xs ${cat === c.id ? 'chip-on' : ''}`}
                onClick={() => setCat(c.id)}
              >
                {t(c.label)}
              </button>
            ))}
          </div>
        </div>
      }
    >
      {/* Lista degli esercizi con scroll fluido nel corpo del foglio */}
      <ul className="space-y-2 pt-2 pb-2">
        {list.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              className="card flex w-full flex-col items-start gap-1 p-2.5 text-left transition-transform active:scale-[0.99] hover:border-brand/50"
              onClick={() => {
                onSelect(item)
                onClose()
              }}
            >
              <div className="flex w-full items-start justify-between gap-2">
                <span className="text-sm font-semibold">{item.name}</span>
                <Badge className="shrink-0 border border-line bg-surface text-[11px] font-medium">
                  {item.equipment}
                </Badge>
              </div>
              <div className="flex flex-wrap gap-2 text-xs text-muted">
                {item.defaultSets && item.defaultReps && (
                  <span>
                    {item.defaultSets} × {item.defaultReps}
                  </span>
                )}
                {item.suggestedLoad && <span className="font-medium text-ink">{item.suggestedLoad}</span>}
                {item.defaultRest && <span>Rec {item.defaultRest}</span>}
              </div>
              {item.notes && <p className="line-clamp-1 text-[11px] italic text-muted">{item.notes}</p>}
            </button>
          </li>
        ))}
        {!list.length && <p className="p-2.5 text-center text-sm text-muted">{t('Nessun esercizio trovato.')}</p>}
      </ul>
    </Sheet>
  )
}

// ---------- editor ----------
interface EditorProps {
  open: boolean
  initial: WorkoutSession | null
  onClose: () => void
  onSave: (s: WorkoutSession) => void
  suggestions: string[]
}

export function WorkoutEditor({ open, initial, onClose, onSave, suggestions }: EditorProps) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={initial && initial.title ? t('Modifica allenamento') : t('Nuovo allenamento')}
    >
      {open && initial && (
        <EditorForm
          key={initial.id}
          initial={initial}
          onSave={onSave}
          onClose={onClose}
          suggestions={suggestions}
        />
      )}
    </Sheet>
  )
}

/** Toglie supersetId ai blocchi rimasti soli (meno di 2 consecutivi). */
const cleanSupersets = (blocks: WorkoutBlock[]): WorkoutBlock[] => {
  const keep = new Set<string>()
  for (const ph of PHASE_ORDER) {
    for (const g of groupBlocks(blocks.filter((b) => b.phase === ph))) if (g.length > 1) g.forEach((b) => keep.add(b.id))
  }
  return blocks.map((b) => (b.supersetId && !keep.has(b.id) ? { ...b, supersetId: undefined } : b))
}

function EditorForm({
  initial,
  onSave,
  onClose,
  suggestions,
}: {
  initial: WorkoutSession
  onSave: (s: WorkoutSession) => void
  onClose: () => void
  suggestions: string[]
}) {
  const [s, setS] = useState<WorkoutSession>(initial)
  const [showSug, setShowSug] = useState(false)
  const [quick, setQuick] = useState('')
  const [pickerPhase, setPickerPhase] = useState<WorkoutBlock['phase'] | null>(null)

  const sug = useMemo(() => {
    const q = s.title.trim().toLowerCase()
    return suggestions.filter((x) => x.toLowerCase().includes(q) && x.toLowerCase() !== q).slice(0, 5)
  }, [s.title, suggestions])

  const patchBlock = (id: string, p: Partial<WorkoutBlock>) =>
    setS({ ...s, blocks: s.blocks.map((b) => (b.id === id ? { ...b, ...p } : b)) })

  const addBlock = (phase: WorkoutBlock['phase']) => {
    const newId = uid('b-')
    setS({ ...s, blocks: [...s.blocks, { id: newId, phase, title: '' }] })
    setTimeout(() => {
      const el = document.getElementById(`block-${newId}`)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
        const input = el.querySelector<HTMLInputElement>('input')
        if (input) input.focus()
      }
    }, 150)
  }

  const addSuperset = (phase: WorkoutBlock['phase']) => {
    const id = uid('ss-')
    const a = { id: uid('b-'), phase, title: '', supersetId: id }
    setS({ ...s, blocks: [...s.blocks, a, { id: uid('b-'), phase, title: '', supersetId: id }] })
    setTimeout(() => document.getElementById(`block-${a.id}`)?.querySelector<HTMLInputElement>('input')?.focus(), 150)
  }

  /** Unisce il blocco al precedente (della stessa fase) in un superset, oppure lo separa. */
  const toggleSuperset = (phase: WorkoutBlock['phase'], blockId: string) => {
    const list = s.blocks.filter((b) => b.phase === phase)
    const i = list.findIndex((b) => b.id === blockId)
    if (i < 1) return
    const cur = list[i]
    const prev = list[i - 1]
    if (cur.supersetId && cur.supersetId === prev.supersetId) {
      setS({ ...s, blocks: s.blocks.map((b) => (b.id === cur.id ? { ...b, supersetId: undefined } : b)) })
      return
    }
    const id = prev.supersetId ?? uid('ss-')
    setS({ ...s, blocks: s.blocks.map((b) => (b.id === prev.id || b.id === cur.id ? { ...b, supersetId: id } : b)) })
  }

  const addFromLibrary = (phase: WorkoutBlock['phase'], item: ExerciseItem) => {
    const newId = uid('b-')
    setS({
      ...s,
      blocks: [
        ...s.blocks,
        {
          id: newId,
          phase,
          title: item.name,
          sets: item.defaultSets,
          reps: item.defaultReps,
          rest: item.defaultRest,
          load: item.suggestedLoad,
          notes: item.notes,
          equipment: item.equipment,
        },
      ],
    })
    setTimeout(() => {
      const el = document.getElementById(`block-${newId}`)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      }
    }, 200)
  }

  const valid = s.title.trim().length > 0

  /** «Scrivi come in Excel»: trasforma il testo in blocchi e li aggiunge. */
  const applyQuick = () => {
    const w = parseWorkoutText(quick)
    if (!w.blocks.length && !w.race) return
    setS({
      ...s,
      ...(w.race ? { race: w.race } : {}),
      title: s.title.trim() ? s.title : w.title,
      discipline: s.blocks.length ? s.discipline : w.discipline,
      blocks: [...s.blocks, ...w.blocks.map((b) => ({ ...b, id: uid('b-') }))],
    })
    setQuick('')
  }

  return (
    <div className="space-y-3 pb-2 w-full max-w-full overflow-x-hidden">
      <Field label={t('Scrivi come in Excel')}>
        <div className="flex gap-2">
          <input
            className="input min-w-0 flex-1"
            value={quick}
            aria-label={t('Scrivi come in Excel')}
            placeholder={t("4 km fondo + 6x1000 @3'45'' rec 2' + 2 km scarico")}
            onChange={(e) => setQuick(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyQuick() } }}
          />
          <button type="button" className="btn btn-soft shrink-0" disabled={!quick.trim()} onClick={applyQuick}>{t('Interpreta')}</button>
        </div>
      </Field>
      <div className="relative">
        <Field label={t('Titolo')}>
          <input
            className="input"
            value={s.title}
            placeholder={t('es. Forza funzionale & Core')}
            onChange={(e) => setS({ ...s, title: e.target.value })}
            onFocus={() => setShowSug(true)}
            onBlur={() => setTimeout(() => setShowSug(false), 250)}
          />
        </Field>
        {showSug && sug.length > 0 && (
          <ul className="card absolute inset-x-0 top-full z-10 mt-1 overflow-hidden">
            {sug.map((x) => (
              <li key={x}>
                <button
                  type="button"
                  className="w-full px-3.5 py-2.5 text-left text-sm active:bg-line/40"
                  onMouseDown={(e) => {
                    e.preventDefault()
                    setS({ ...s, title: x })
                    setShowSug(false)
                  }}
                >
                  {x}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Field label={t('Data')}>
        <input
          type="date"
          className="input"
          value={s.date}
          onChange={(e) => e.target.value && setS({ ...s, date: e.target.value })}
        />
      </Field>

      <div>
        <span className="label">{t('Disciplina')}</span>
        <div className="flex flex-wrap gap-2">
          {DISCIPLINE_ORDER.map((k) => {
            const Icon = DISCIPLINES[k].icon
            return (
              <button
                key={k}
                type="button"
                className={`chip ${s.discipline === k ? 'chip-on' : ''}`}
                onClick={() => {
                  const currentTitle = s.title.trim()
                  const isGenericTitle =
                    !currentTitle ||
                    Object.values(DISCIPLINES).some((d) => currentTitle === t(d.label) || currentTitle === d.label)
                  setS({
                    ...s,
                    discipline: k,
                    title: isGenericTitle ? t(DISCIPLINES[k].label) : s.title,
                  })
                }}
              >
                <Icon size={14} />
                {t(DISCIPLINES[k].label)}
              </button>
            )
          })}
        </div>
      </div>

      <div className="space-y-2 rounded-lg border border-line p-2.5">
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-1.5 text-sm font-semibold"><Flag size={16} className="text-brand" />{t('È una gara')}</span>
          <Toggle checked={!!s.race} label={t('È una gara')} onChange={(on) => setS({ ...s, race: on ? { distanceKm: 10 } : undefined })} />
        </div>
        {s.race && (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {STANDARD_DISTANCES.map((d) => (
                <button key={d.km} type="button" aria-pressed={s.race!.distanceKm === d.km} className={`chip !py-0.5 ${s.race!.distanceKm === d.km ? 'chip-on' : ''}`} onClick={() => setS({ ...s, race: { ...s.race!, distanceKm: d.km } })}>{t(d.label)}</button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label={t('Distanza (km)')}>
                <input className="input" inputMode="decimal" aria-label={t('Distanza della gara (km)')} value={s.race.distanceKm} onChange={(e) => { const v = parseNum(e.target.value); setS({ ...s, race: { ...s.race!, distanceKm: v && v > 0 ? v : 0 } }) }} />
              </Field>
              <Field label={t('Tempo obiettivo')}>
                <input className="input" placeholder="39:30" aria-label={t('Tempo obiettivo')} defaultValue={s.race.goalSec ? fmtDuration(s.race.goalSec) : ''} onChange={(e) => { const v = parseDuration(e.target.value); setS({ ...s, race: { ...s.race!, goalSec: v ?? undefined } }) }} />
              </Field>
            </div>
          </div>
        )}
      </div>

      {PHASE_ORDER.map((ph) => (
        <div key={ph} className="space-y-2">
          <p className="label">{t(PHASES[ph])}</p>
          {s.blocks
            .filter((b) => b.phase === ph)
            .map((b, bi, arr) => (
              <div
                key={b.id}
                id={`block-${b.id}`}
                className={`space-y-2 rounded-lg border bg-surface p-2.5 transition-colors focus-within:border-brand/60 ${b.supersetId ? 'border-brand/40 border-l-4' : 'border-line'}`}
              >
                {bi > 0 && (
                  <button
                    type="button"
                    className="flex items-center gap-1 text-[11px] font-semibold text-brand"
                    onClick={() => toggleSuperset(ph, b.id)}
                  >
                    {b.supersetId && b.supersetId === arr[bi - 1].supersetId ? <Link2Off size={13} /> : <Link2 size={13} />}
                    {b.supersetId && b.supersetId === arr[bi - 1].supersetId ? t('Separa dal superset') : t('Unisci al precedente in superset')}
                  </button>
                )}
                <div className="flex items-center gap-2">
                  <input
                    className="input font-medium min-w-0"
                    value={b.title}
                    placeholder={t('Nome esercizio')}
                    aria-label={t('Nome esercizio')}
                    onChange={(e) => patchBlock(b.id, { title: e.target.value })}
                  />
                  <button
                    type="button"
                    className="icon-btn !text-exp shrink-0"
                    aria-label={t('Rimuovi blocco')}
                    onClick={() => setS({ ...s, blocks: s.blocks.filter((x) => x.id !== b.id) })}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block min-w-0">
                    <span className="text-[11px] font-semibold text-muted block truncate">{t('Serie')}</span>
                    <input
                      className="input !py-2 min-w-0"
                      value={b.sets ?? ''}
                      placeholder="4"
                      onChange={(e) => patchBlock(b.id, { sets: e.target.value })}
                    />
                  </label>
                  <label className="block min-w-0">
                    <span className="text-[11px] font-semibold text-muted block truncate">{t('Ripetizioni')}</span>
                    <input
                      className="input !py-2 min-w-0"
                      value={b.reps ?? ''}
                      placeholder="6"
                      onChange={(e) => patchBlock(b.id, { reps: e.target.value })}
                    />
                  </label>

                  <label className="col-span-2 block min-w-0">
                    <span className="text-[11px] font-semibold text-muted block truncate">{t('Carico / Impostazioni')}</span>
                    <input
                      className="input !py-2 min-w-0"
                      value={b.load ?? ''}
                      placeholder={t('es. Manubri da 12 kg, Bilanciere 40 kg')}
                      onChange={(e) => patchBlock(b.id, { load: e.target.value })}
                    />
                  </label>

                  <label className="block min-w-0">
                    <span className="text-[11px] font-semibold text-muted block truncate">{t('Recupero')}</span>
                    <input
                      className="input !py-2 min-w-0"
                      value={b.rest ?? ''}
                      placeholder="90''"
                      onChange={(e) => patchBlock(b.id, { rest: e.target.value })}
                    />
                  </label>
                  <label className="block min-w-0">
                    <span className="text-[11px] font-semibold text-muted block truncate">{t('Durata')}</span>
                    <input
                      className="input !py-2 min-w-0"
                      value={b.duration ?? ''}
                      placeholder="20'"
                      onChange={(e) => patchBlock(b.id, { duration: e.target.value })}
                    />
                  </label>
                </div>

                <label className="block min-w-0">
                  <span className="text-[11px] font-semibold text-muted block truncate">{t('Note tecniche esercizio')}</span>
                  <textarea
                    className="input min-h-[58px] resize-none !py-2 !text-xs leading-relaxed min-w-0"
                    rows={2}
                    value={b.notes ?? ''}
                    placeholder={t('Note tecniche esercizio (es. postura, traiettoria, gomiti alti, spinta...)')}
                    aria-label={t('Note tecniche esercizio')}
                    onChange={(e) => patchBlock(b.id, { notes: e.target.value })}
                  />
                </label>
              </div>
            ))}
          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-primary flex-1 !py-1.5 !text-xs"
              onClick={() => setPickerPhase(ph)}
            >
              <Dumbbell size={15} />
              {t('Scegli da libreria esercizi')}
            </button>
            <button
              type="button"
              className="btn btn-soft flex-1 !py-1.5 !text-xs"
              onClick={() => addBlock(ph)}
            >
              <CirclePlus size={15} />
              {t('Esercizio personalizzato')}
            </button>
          </div>
          <button type="button" className="btn btn-soft w-full !py-2 !text-xs" onClick={() => addSuperset(ph)}>
            <Link2 size={15} />
            {t('Aggiungi superset')}
          </button>
        </div>
      ))}

      <Field label={t('Note tecniche del coach')}>
        <textarea
          className="input min-h-20"
          value={s.coachNotes}
          placeholder={t('Obiettivi della sessione, raccomandazioni per il gruppo o per l’atleta…')}
          onChange={(e) => setS({ ...s, coachNotes: e.target.value })}
        />
      </Field>

      <div className="flex gap-2 pt-1">
        <button type="button" className="btn btn-soft flex-1" onClick={onClose}>
          {t('Annulla')}
        </button>
        <button
          type="button"
          className="btn btn-primary flex-1"
          disabled={!valid}
          onClick={() => {
            onSave({
              ...s,
              title: s.title.trim(),
              race: s.race && s.race.distanceKm > 0 ? s.race : undefined,
              blocks: cleanSupersets(s.blocks.filter((b) => b.title.trim() || b.notes || b.duration || b.load)),
            })
            onClose()
          }}
        >
          {t('Salva')}
        </button>
      </div>

      <ExercisePickerSheet
        open={pickerPhase !== null}
        onClose={() => setPickerPhase(null)}
        onSelect={(item) => {
          if (pickerPhase) addFromLibrary(pickerPhase, item)
        }}
      />
    </div>
  )
}

const PAIN_ZONES = [T('Polpaccio'), T('Flessore'), T('Adduttore'), T('Quadricipite'), T('Ginocchio'), T('Caviglia'), T('Piede'), T('Anca'), T('Schiena'), T('Spalla'), T('Altro')]

// ---------- feedback post-allenamento ----------
export function FeedbackSheet({
  s,
  onClose,
  onSave,
  defaultDurationMin,
}: {
  s: WorkoutSession | null
  onClose: () => void
  onSave: (status: SessionStatus, fb: WorkoutFeedback | null) => void
  defaultDurationMin?: number
}) {
  return (
    <Sheet open={!!s} onClose={onClose} title={t('Com’è andata?')}>
      {s && <FeedbackForm key={s.id} s={s} onSave={onSave} onClose={onClose} defaultDurationMin={defaultDurationMin} />}
    </Sheet>
  )
}

function FeedbackForm({
  s,
  onSave,
  onClose,
  defaultDurationMin,
}: {
  s: WorkoutSession
  onSave: (status: SessionStatus, fb: WorkoutFeedback | null) => void
  onClose: () => void
  defaultDurationMin?: number
}) {
  const fb = s.feedback
  const [status, setStatus] = useState<SessionStatus>(s.status === 'planned' ? 'done' : s.status)
  const [dur, setDur] = useState((fb?.durationMin ?? defaultDurationMin)?.toString() ?? '')
  const [rpe, setRpe] = useState<number | undefined>(fb?.rpe)
  const [feel, setFeel] = useState(fb?.feel)
  const [comment, setComment] = useState(fb?.comment ?? '')
  const [dist, setDist] = useState(fb?.distanceKm?.toString() ?? '')
  const [pace, setPace] = useState(fb?.avgPace ?? '')
  const isRun = s.discipline.startsWith('run_') || !!s.race // distanza e passo servono per la corsa e le gare
  const [act, setAct] = useState<Partial<WorkoutFeedback> | null>(null)
  const [actMsg, setActMsg] = useState('')
  const [pain, setPain] = useState<PainEntry[]>(fb?.pain ?? [])
  const [official, setOfficial] = useState(fb?.timeSec ? fmtDuration(fb.timeSec) : '')
  const fileRef = useRef<HTMLInputElement>(null)
  const loadActivity = async (f: File) => {
    try {
      const a = activityToFeedback(parseActivityFile(await f.arrayBuffer()))
      setAct(a)
      if (a.durationMin) setDur(String(a.durationMin))
      if (a.distanceKm) setDist(String(a.distanceKm))
      if (a.avgPace) setPace(a.avgPace)
      if (s.race && a.timeSec && !official) setOfficial(fmtDuration(a.timeSec))
      setActMsg([a.distanceKm && `${a.distanceKm} km`, a.avgPace && `${a.avgPace} /km`, a.avgHr && `${a.avgHr} bpm`, a.laps && `${a.laps.length} ${t('parziali')}`].filter(Boolean).join(' · '))
    } catch (x) { setAct(null); setActMsg(x instanceof Error ? x.message : String(x)) }
  }
  const togglePain = (zone: string) => setPain((p) => (p.some((x) => x.zone === zone) ? p.filter((x) => x.zone !== zone) : [...p, { zone, level: 3 }]))
  const skipped = status === 'skipped'

  const save = () => {
    onSave(status, {
      timeSec: skipped || !s.race ? undefined : parseDuration(official) ?? undefined,
      durationMin: skipped ? undefined : parseNum(dur) ?? (s.race && parseDuration(official) ? Math.round(parseDuration(official)! / 60) : undefined),
      distanceKm: skipped ? undefined : isRun || act ? parseNum(dist) : fb?.distanceKm,
      avgPace: skipped ? undefined : isRun || act ? pace.trim() || undefined : fb?.avgPace,
      elevGain: skipped ? undefined : act ? act.elevGain : fb?.elevGain,
      avgHr: skipped ? undefined : act ? act.avgHr : fb?.avgHr,
      maxHr: skipped ? undefined : act ? act.maxHr : fb?.maxHr,
      cadence: skipped ? undefined : act ? act.cadence : fb?.cadence,
      laps: skipped ? undefined : act ? act.laps : fb?.laps,
      pain: pain.length ? pain : undefined,
      rpe: skipped ? undefined : rpe,
      feel,
      comment: comment.trim() || undefined,
      loggedAt: '',
    })
    onClose()
  }

  return (
    <div className="space-y-3 pb-2">
      <Segmented
        id="fb-status"
        value={status}
        onChange={setStatus}
        options={[
          { value: 'done', label: t('Completato') },
          { value: 'partial', label: t('Parziale') },
          { value: 'skipped', label: t('Saltato') },
        ]}
      />
      {!skipped && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Field label={t('Durata (min)')}>
              <input className="input" inputMode="decimal" value={dur} onChange={(e) => setDur(e.target.value)} />
            </Field>
            <div>
              <span className="label">{t('Sforzo (RPE 1-10)')}</span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={1}
                  max={10}
                  className="input font-bold"
                  placeholder="1-10"
                  value={rpe ?? ''}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10)
                    setRpe(Number.isFinite(v) ? Math.min(10, Math.max(1, v)) : undefined)
                  }}
                />
              </div>
            </div>
          </div>
          {s.race && (
            <Field label={t('Tempo ufficiale (mm:ss o h:mm:ss)')}>
              <input className="input" placeholder="39:38" aria-label={t('Tempo ufficiale')} value={official} onChange={(e) => setOfficial(e.target.value)} />
            </Field>
          )}
          {(isRun || s.discipline === 'ergo') && (
            <div className="space-y-1">
              <input ref={fileRef} type="file" hidden accept=".fit,.gpx,.tcx" onChange={(ev) => { const f = ev.target.files?.[0]; ev.target.value = ''; if (f) void loadActivity(f) }} />
              <button type="button" className="btn btn-soft w-full" onClick={() => fileRef.current?.click()}><Upload size={16} />{t('Carica l’attività (FIT, GPX, TCX)')}</button>
              {actMsg && <p className="text-xs text-muted" data-testid="act-msg">{actMsg}</p>}
            </div>
          )}
          {isRun && (
            <div className="grid grid-cols-2 gap-2">
              <Field label={t('Distanza (km)')}>
                <input className="input" inputMode="decimal" value={dist} onChange={(e) => setDist(e.target.value)} />
              </Field>
              <Field label={t('Passo medio')}>
                <input className="input" placeholder="5:10" value={pace} onChange={(e) => setPace(e.target.value)} />
              </Field>
            </div>
          )}
          <div>
            <span className="label">{t('Sforzo percepito (RPE)')}</span>
            <div className="grid grid-cols-5 gap-2">
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={rpe === n}
                  onClick={() => setRpe(rpe === n ? undefined : n)}
                  className={`chip justify-center !px-0 ${rpe === n ? 'chip-on' : ''}`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
      <div>
        <span className="label">{t('Sensazioni')}</span>
        <div className="flex flex-wrap gap-2">
          {FEELS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={feel === f.id}
              onClick={() => setFeel(feel === f.id ? undefined : f.id)}
              className={`chip ${feel === f.id ? 'chip-on' : ''}`}
            >
              <span aria-hidden>{f.emoji}</span>
              {t(f.label)}
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className="label">{t('Fastidi fisici')}</span>
        <div className="flex flex-wrap gap-1.5">
          {PAIN_ZONES.map((z) => (
            <button key={z} type="button" aria-pressed={pain.some((x) => x.zone === z)} onClick={() => togglePain(z)} className={`chip !py-0.5 ${pain.some((x) => x.zone === z) ? 'chip-on' : ''}`}>{t(z)}</button>
          ))}
        </div>
        {pain.map((p) => (
          <label key={p.zone} className="mt-1.5 flex items-center gap-2 text-sm">
            <span className="w-28 shrink-0 font-semibold">{t(p.zone)}</span>
            <input type="range" min={0} max={10} value={p.level} aria-label={`${t('Intensità')} ${t(p.zone)}`} className="min-w-0 flex-1" onChange={(ev) => setPain((arr) => arr.map((x) => (x.zone === p.zone ? { ...x, level: +ev.target.value } : x)))} />
            <span className="w-10 text-right font-bold">{p.level}/10</span>
          </label>
        ))}
      </div>
      <Field label={t('Commento per il coach')}>
        <textarea
          className="input min-h-20"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder={t('Come ti sei sentito, carichi usati, affaticamento, dettagli utili…')}
        />
      </Field>
      <div className="flex gap-2">
        <button type="button" className="btn btn-soft flex-1" onClick={onClose}>
          {t('Annulla')}
        </button>
        <button type="button" className="btn btn-primary flex-1" onClick={save}>
          {t('Salva')}
        </button>
      </div>
    </div>
  )
}
