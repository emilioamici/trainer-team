import { useEffect, useMemo, useState } from 'react'
import { Share2, BookmarkPlus, BookMarked, Check, CirclePlus, Copy, Dumbbell, FileText, Link2, Link2Off, MessageSquare, Pencil, Timer, Trash2, X, Loader2, Download } from 'lucide-react'
import { t } from '../i18n'
import { StravaPicker, type StravaPick } from './StravaPicker'
import { clock, plannedKm } from '../lib/stravaMap'
import { StravaBadge, StravaLogo } from './StravaBadge'
import { useEngine } from '../state/store'
import { stravaAvailable } from '../services/stravaService'
import { DISCIPLINES, DISCIPLINE_ORDER, FEELS, INTERVAL_PHASES, isFondo, isGoal, isRun, sheetsLabel, sheetsOf, timerBlocksOf, PHASES, PHASE_ORDER, STATUS_BADGE, STATUS_LABEL } from '../lib/disciplines'
import { fmtLong } from '../lib/dates'
import { parseNum, saveFile } from '../lib/files'
import { fitFilesFor, type FitFile } from '../lib/fit'

export const saveFit = (f: FitFile) => void saveFile(f.fileName, new Blob([f.bytes as BlobPart], { type: 'application/octet-stream' }), 'application/octet-stream')
export const fitLabels = () => ({ fondo: t('Scarica .fit'), warmup: t('Warm up .fit'), main: t('Main set .fit'), cooldown: t('Cool down .fit') })
import { uid } from '../lib/ids'
import { applyTemplate, parseSlots, parseTarget, SHEET_SLOTS, sheetFromTemplate } from '../lib/db'
import { groupBlocks } from '../lib/timer'
import { EXERCISE_CATEGORIES, searchExercises, type ExerciseCategory, type ExerciseItem } from '../lib/exercises'
import type { Discipline, RunTarget, SessionStatus, SheetSlot, Split, StrengthSheet, WorkoutBlock, WorkoutFeedback, WorkoutSession, WorkoutTemplate } from '../types'
import { TemplatePickerSheet } from './TemplateSheets'
import { Badge, Chip, Confirm, Segmented, SelectField, Sheet, TextArea, TextField } from './ui'

// ---------- visualizzazione ----------
const detailPills = (b: WorkoutBlock): string[] => {
  const out: string[] = []
  if (b.sets && b.reps) out.push(`${b.sets} × ${b.reps}`)
  else if (b.sets && b.distance) out.push(`${b.sets} × ${b.distance}`)
  else if (b.sets) out.push(t('{n} serie', { n: b.sets }))
  else if (b.reps) out.push(t('{n} rip.', { n: b.reps }))
  if (b.distance && !(b.sets && !b.reps)) out.push(b.distance)
  if (b.pace) out.push(b.pace)
  if (b.load) out.push(b.load)
  if (b.rest) out.push(t('Rec {v}', { v: b.rest }))
  if (b.duration) out.push(b.duration)
  return out
}

function BlockItem({ b, tag, onTimer, fit }: { b: WorkoutBlock; tag?: string; onTimer?: () => void; fit?: FitFile }) {
  return (
    <div className="rounded-xl bg-surface-container-high px-2.5 py-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">
          {tag && <span className="mr-1.5 rounded-md bg-secondary-container px-1.5 py-0.5 text-[11px] font-bold text-primary">{tag}</span>}
          {b.title || t('Senza titolo')}
        </p>
        {b.equipment && (
          <span className="shrink-0 rounded-full border border-outline-variant bg-surface px-2 py-0.5 text-[11px] font-medium text-on-surface-variant">
            {b.equipment}
          </span>
        )}
        {onTimer && (
          <button type="button" className="icon-btn !min-h-8 !min-w-8 !p-1 shrink-0 !text-primary" aria-label={`${t('Timer')}: ${b.title || t('Senza titolo')}`} onClick={onTimer}>
            <Timer size={16} />
          </button>
        )}
        {fit && (
          <button type="button" className="icon-btn !min-h-8 !min-w-8 !p-1 shrink-0 !text-primary" aria-label={fit.label} title={fit.label} onClick={() => saveFit(fit)}>
            <Download size={16} />
          </button>
        )}
      </div>
      {detailPills(b).length > 0 && (
        <div className="mt-1 flex flex-wrap gap-1">
          {detailPills(b).map((p, i) => (
            <span key={i} className="rounded-full border border-outline-variant bg-surface px-2 py-px text-xs font-semibold">
              {p}
            </span>
          ))}
        </div>
      )}
      {b.notes && <p className="mt-1 text-xs text-on-surface-variant whitespace-pre-wrap">{b.notes}</p>}
    </div>
  )
}

/** `onTimer` (facoltativo): mostra un timer per ogni esercizio e per ogni superset; riceve gli id dei blocchi da cronometrare. */
/** Obiettivo dei fondi: distanza, durata, passo. */
export function RunTargetView({ target }: { target?: RunTarget }) {
  const bits = [target?.distance, target?.duration, target?.pace ? t('Passo {v}', { v: target.pace }) : ''].filter(Boolean)
  if (!bits.length) return null
  return (
    <p className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-secondary-container p-3 text-sm" data-testid="run-target-view">
      <span className="font-semibold text-primary">{t('Obiettivo')}:</span>
      {bits.map((b, i) => <span key={i} className="rounded-full border border-outline-variant bg-surface px-2 py-px text-xs font-semibold">{b}</span>)}
    </p>
  )
}

export function BlockList({ blocks, onTimer, interval = false, fits }: { blocks: WorkoutBlock[]; onTimer?: (blockIds: string[]) => void; interval?: boolean; /** corsa a intervalli: il file .fit di ogni fase, scaricabile dal suo blocco */ fits?: FitFile[] }) {
  return (
    <div className="space-y-2">
      {PHASE_ORDER.map((ph) => {
        const list = blocks.filter((b) => b.phase === ph)
        if (!list.length) return null
        return (
          <div key={ph}>
            <p className="label">{t((interval ? INTERVAL_PHASES : PHASES)[ph])}</p>
            <ul className="space-y-1.5">
              {groupBlocks(list).map((g, gi) =>
                g.length === 1 ? (
                  <li key={g[0].id}><BlockItem b={g[0]} fit={gi === 0 ? fits?.find((f) => f.phase === ph) : undefined} onTimer={onTimer && (() => onTimer([g[0].id]))} /></li>
                ) : (
                  <li key={g[0].id} data-testid="superset" className="space-y-1.5 rounded-2xl border border-primary p-1.5">
                    <p className="flex items-center gap-1 px-1.5 pt-0.5 text-[11px] font-bold uppercase tracking-wide text-primary">
                      <Link2 size={12} />{t('Superset')} {String.fromCharCode(65 + (gi % 26))}
                      {onTimer && (
                        <button type="button" className="ml-auto flex items-center gap-1 rounded-full bg-secondary-container px-2 py-0.5 text-[11px] font-bold normal-case tracking-normal" aria-label={`${t('Timer')}: ${t('Superset')} ${String.fromCharCode(65 + (gi % 26))}`} onClick={() => onTimer(g.map((b) => b.id))}>
                          <Timer size={12} />{t('Timer')}
                        </button>
                      )}
                    </p>
                    {g.map((b, i) => <BlockItem key={b.id} b={b} tag={`${String.fromCharCode(65 + (gi % 26))}${i + 1}`} onTimer={onTimer && (() => onTimer([b.id]))} />)}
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

/** Tempo e passo di ogni giro/ripetuta importati da Strava (es. 5 × 600 m). */
export function SplitsList({ splits }: { splits: Split[] }) {
  return (
    <details className="mt-0.5 text-xs" data-testid="splits">
      <summary className="cursor-pointer select-none font-semibold text-primary">{t('Split ({n})', { n: splits.length })}</summary>
      <ol className="mt-1 space-y-0.5 tabular-nums">
        {splits.map((x, i) => (
          <li key={i}>
            <b>{i + 1}</b> · {x.distanceM !== undefined ? (x.distanceM < 1000 ? `${x.distanceM} m` : `${Math.round(x.distanceM / 10) / 100} km`) : ''}{x.sec ? ` · ${clock(x.sec)}` : ''}{x.pace ? ` · ${x.pace}` : ''}
          </li>
        ))}
      </ol>
    </details>
  )
}

/** Scelta di una o più schede (es. attivazione + giorno 1 + scarico): un tocco accende o spegne la scheda. */
export function SheetPicker({ label, value, options, onChange, testId }: {
  label: string; value: SheetSlot[]; options: { slot: SheetSlot; name?: string }[]; onChange: (slots: SheetSlot[]) => void; testId?: string
}) {
  const toggle = (n: SheetSlot) => onChange(parseSlots(value.includes(n) ? value.filter((x) => x !== n) : [...value, n]) ?? [])
  return (
    <div className="space-y-2" role="group" aria-label={label} data-testid={testId}>
      <span className="label">{label}</span>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <Chip key={o.slot} selected={value.includes(o.slot)} onClick={() => toggle(o.slot)} className="max-w-full">
            <span className="truncate">{t('Scheda {n}', { n: o.slot })}{o.name ? ` · ${o.name}` : ''}</span>
          </Chip>
        ))}
      </div>
    </div>
  )
}

/** L'atleta sceglie prima quali schede fare (se il coach non le ha assegnate): così ha gli esercizi e il timer. */
export function SheetChooser({ s, sheets, onChoose }: { s: WorkoutSession; sheets: StrengthSheet[]; onChoose: (s: WorkoutSession, slots: SheetSlot[] | undefined) => void }) {
  const value = s.chosenSlots?.length ? s.chosenSlots : s.feedback?.sheetSlots ?? []
  return <SheetPicker label={t('Quali schede fai?')} testId="sheet-chooser" value={value} options={sheets.map((x) => ({ slot: x.slot, name: x.name }))} onChange={(v) => onChoose(s, v.length ? v : undefined)} />
}

/** Riquadri delle schede da fare, uno per scheda, con esercizi e timer. */
export function SheetRefs({ list, onTimer }: { list: { slot: SheetSlot; sheet?: StrengthSheet }[]; onTimer?: (ids: string[]) => void }) {
  return (
    <>
      {list.map(({ slot, sheet }) => (
        <div key={slot} className="rounded-2xl border border-outline-variant bg-surface p-3" data-testid="sheet-ref">
          <p className="flex items-center gap-1.5 text-sm font-bold"><Dumbbell size={14} className="text-warning" />{t('Scheda {n}', { n: slot })}{sheet ? ` · ${sheet.name}` : ''}</p>
          {sheet ? (
            <div className="mt-2 space-y-2">
              {sheet.notes && <p className="text-xs text-on-surface-variant whitespace-pre-wrap">{sheet.notes}</p>}
              <BlockList blocks={sheet.blocks} onTimer={onTimer} />
            </div>
          ) : <p className="mt-1 text-xs text-on-surface-variant">{t('Il coach non ha ancora condiviso questa scheda.')}</p>}
        </div>
      ))}
    </>
  )
}

/** Risultati per fase (Warm up · Main set · Cool down) di una corsa a intervalli. */
export function PhasesLine({ phases }: { phases: NonNullable<WorkoutFeedback['phases']> }) {
  return (
    <ul className="space-y-0.5 text-sm text-on-surface-variant" data-testid="phase-results">
      {PHASE_ORDER.filter((ph) => phases[ph]).map((ph) => {
        const r = phases[ph]!
        return <li key={ph}><span className="font-semibold text-fg">{t(INTERVAL_PHASES[ph])}</span>: {[r.distanceKm !== undefined ? `${r.distanceKm} km` : '', r.durationMin ? `${r.durationMin}'` : '', r.avgPace ?? ''].filter(Boolean).join(' · ')}{r.strava && <> <StravaBadge label={false} /></>}{r.splits && <SplitsList splits={r.splits} />}</li>
      })}
    </ul>
  )
}

export function FeedbackSummary({ fb, status, sheets }: { fb: WorkoutFeedback | null; status: SessionStatus; sheets?: StrengthSheet[] }) {
  if (status === 'planned') return null
  const feel = FEELS.find((f) => f.id === fb?.feel)
  const bits = [
    fb?.distanceKm ? `${fb.distanceKm} km` : '',
    fb?.durationMin ? `${fb.durationMin}'` : '',
    fb?.avgPace ? t('Passo {v}', { v: fb.avgPace }) : '',
    fb?.rpe ? `RPE ${fb.rpe}/10` : '',
  ].filter(Boolean)
  return (
    <div className="rounded-2xl bg-success-container p-3 text-sm">
      <p className="flex items-center gap-2 font-semibold">
        <Badge className={STATUS_BADGE[status]}>{t(STATUS_LABEL[status])}</Badge>
        {feel && (
          <span title={t(feel.label)}>
            {feel.emoji} <span className="text-xs text-on-surface-variant">{t(feel.label)}</span>
          </span>
        )}
      </p>
      {!!fb?.sheetSlots?.length && <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold" data-testid="fb-sheet"><Dumbbell size={13} className="shrink-0 text-warning" />{fb.sheetSlots.length > 1 ? t('Schede eseguite') : t('Scheda eseguita')}: {sheetsLabel(fb.sheetSlots.map((slot) => ({ slot, sheet: sheets?.find((x) => x.slot === slot) })))}</p>}
      {bits.length > 0 && <p className="mt-1.5 text-on-surface-variant">{bits.join(' · ')}{fb?.strava && <> <StravaBadge /></>}</p>}
      {fb?.splits && <div className="mt-1.5"><SplitsList splits={fb.splits} /></div>}
      {fb?.phases && <div className="mt-1.5"><PhasesLine phases={fb.phases} /></div>}
      {fb?.comment && (
        <p className="mt-1.5 flex gap-1.5">
          <MessageSquare size={14} className="mt-0.5 shrink-0 text-on-surface-variant" />
          {fb.comment}
        </p>
      )}
    </div>
  )
}

export function WorkoutRow({
  s,
  onClick,
  flat,
  hideStatus,
}: {
  s: WorkoutSession
  onClick: () => void
  /** riga piatta per liste compatte (senza riquadro proprio) */
  flat?: boolean
  /** nasconde il badge di stato (lo mostra già la fascia del giorno) */
  hideStatus?: boolean
}) {
  const d = DISCIPLINES[s.discipline]
  const Icon = d.icon

  return (
    <button onClick={onClick} className={flat ? 'flex w-full items-center gap-3 px-3 py-2 text-left active:bg-surface-container-high' : 'card flex w-full items-center gap-3 p-3 text-left transition-transform active:scale-[0.98]'}>
      <span className={`flex shrink-0 items-center justify-center ${flat ? 'h-8 w-8 rounded-xl' : 'h-10 w-10 rounded-2xl'} ${d.badge}`}>
        <Icon size={flat ? 16 : 20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block truncate font-semibold ${flat ? 'text-sm' : ''}`}>{s.title || t('Senza titolo')}</span>
        <span className="flex items-center gap-2 truncate text-xs text-on-surface-variant">
          <span>{t(d.label)}</span>
        </span>
      </span>
      {s.status !== 'planned' && !hideStatus && (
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
  onStartTimer?: (s: WorkoutSession, blockIds?: string[]) => void
  /** coach: salva l'allenamento come modello riutilizzabile */
  onSaveTemplate?: (s: WorkoutSession) => void
  /** condivisione dell'allenamento: testo per WhatsApp, copia del testo, PDF da stampare */
  sheets?: StrengthSheet[]
  /** atleta: sceglie la scheda da fare quando il coach non l'ha assegnata */
  onChooseSheet?: (s: WorkoutSession, slots: SheetSlot[] | undefined) => void
  share?: { whatsapp: (s: WorkoutSession) => void; copy: (s: WorkoutSession) => void; pdf: (s: WorkoutSession) => void; pdfBusy: boolean; pdfReady: boolean; pdfSave: () => void }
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
  onSaveTemplate,
  share,
  sheets,
  onChooseSheet,
}: DetailProps) {
  const [ask, setAsk] = useState(false)
  const d = s ? DISCIPLINES[s.discipline] : null
  const Icon = d?.icon
  const fitFiles = s ? fitFilesFor(s, fitLabels()) : []
  const run = !!s && isRun(s.discipline)
  const [shareOpen, setShareOpen] = useState(false)
  const sheetList = s ? sheetsOf(s, sheets) : []
  const timerCount = s ? timerBlocksOf(s, sheets).length : 0
  const goal = !!s && isGoal(s.discipline)

  const shareBlock = share && s ? (
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-2">
                  <button className="btn btn-tonal !px-2" onClick={() => share.whatsapp(s)}><img src={`${import.meta.env.BASE_URL}brand/whatsapp.webp`} alt="" draggable={false} className="h-5 w-5" />WhatsApp</button>
                  <button className="btn btn-tonal !px-2" onClick={() => share.copy(s)}><Copy size={16} />{t('Copia testo')}</button>
                  <button className="btn btn-tonal !px-2" disabled={share.pdfBusy} onClick={() => share.pdf(s)}>
                    {share.pdfBusy ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}PDF
                  </button>
                </div>
                {share.pdfReady && (
                  <button className="btn btn-filled w-full" onClick={share.pdfSave}><Download size={16} />{t('Il PDF è pronto')} · {t('Salva o condividi il PDF')}</button>
                )}
              </div>
  ) : null

  return (
    <>
      <Sheet
        open={!!s}
        onClose={onClose}
        title={s?.title || t('Allenamento')}
        footer={
          s && (canLog || (!run && onStartTimer && timerCount > 0) || (run && share)) && (
            <div className="flex gap-2">
              {run && share && (
                <button className="btn btn-tonal flex-1 !py-3" onClick={() => setShareOpen(true)}>
                  <Share2 size={18} />{t('Condividi')}
                </button>
              )}
              {!run && !goal && onStartTimer && timerCount > 0 && (
                <button className="btn btn-tonal flex-1 !py-3" onClick={() => onStartTimer(s)}>
                  {s.discipline === 'potenziamento' ? <><Dumbbell size={18} />{t('Avvia allenamento')}</> : <><Timer size={18} />{t('Avvia timer')}</>}
                </button>
              )}
              {canLog && (
                <button className="btn btn-filled flex-[2] !py-3" onClick={() => onFeedback(s)}>
                  <Check size={18} />
                  {goal ? (s.status === 'planned' ? t('Inserisci il risultato') : t('Modifica il risultato')) : s.status === 'planned' ? t('Completa & inserisci feedback') : t('Modifica feedback')}
                </button>
              )}
            </div>
          )
        }
      >
        {s && d && Icon && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className={d.badge}>
                <Icon size={12} />
                {t(d.label)}
              </Badge>
              <span className="text-xs text-on-surface-variant">{fmtLong(s.date)}</span>
            </div>

            {s.coachNotes && (
              <p className="rounded-2xl bg-secondary-container p-3 text-sm">
                <span className="font-semibold text-primary">{t('Note del coach')}: </span>
                {s.coachNotes}
              </p>
            )}

            {(isFondo(s.discipline) || goal) && <RunTargetView target={s.target} />}
            {s.discipline === 'potenziamento' && !s.sheetSlots?.length && onChooseSheet && (sheets?.length ?? 0) > 0 && <SheetChooser s={s} sheets={sheets!} onChoose={onChooseSheet} />}
            <SheetRefs list={sheetList} onTimer={onStartTimer ? (ids) => onStartTimer(s, ids) : undefined} />

            {s.blocks.length ? (
              <BlockList blocks={s.blocks} interval={s.discipline === 'corsa_intervalli'} fits={fitFiles} onTimer={!run && onStartTimer ? (ids) => onStartTimer(s, ids) : undefined} />
            ) : !isFondo(s.discipline) && !goal && !sheetList.length ? (
              <p className="text-sm text-on-surface-variant">{t('Nessun blocco: aggiungili con Modifica.')}</p>
            ) : null}

            <FeedbackSummary fb={s.feedback} status={s.status} sheets={sheets} />

            {fitFiles.length > 0 && !fitFiles[0].phase && (
              <div className="space-y-1.5" data-testid="fit-files">
                <span className="label">{t('File .fit per l’orologio')}</span>
                <div className="flex flex-wrap gap-2">
                  {fitFiles.map((f) => (
                    <button key={f.fileName} type="button" className="btn btn-tonal !px-3 !py-2 !text-xs" onClick={() => saveFit(f)}>
                      <Download size={14} />{f.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {share && !run && shareBlock}

            {canEdit && (
              <div className="flex gap-2">
                <button className="btn btn-tonal flex-1" onClick={() => onEdit(s)}>
                  <Pencil size={16} />
                  {t('Modifica')}
                </button>
                {!goal && <button className="btn btn-tonal flex-1" onClick={() => onDuplicate(s)}>
                  <Copy size={16} />
                  {t('Duplica')}
                </button>}
                <button className="btn btn-danger" onClick={() => setAsk(true)} aria-label={t('Elimina')}>
                  <Trash2 size={16} />
                </button>
              </div>
            )}
            {canEdit && !goal && onSaveTemplate && s.blocks.length > 0 && (
              <button className="btn btn-text w-full" onClick={() => onSaveTemplate(s)}>
                <BookmarkPlus size={16} />{t('Salva come modello')}
              </button>
            )}
          </div>
        )}
      </Sheet>
      <Sheet open={shareOpen && run} onClose={() => setShareOpen(false)} zIndex={60} title={t('Condividi')}>
        <div className="px-5 pb-4">{shareBlock}</div>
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
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-on-surface-variant hover:text-on-surface active:scale-90"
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
              className={`chip whitespace-nowrap !py-1.5 !text-xs ${cat === 'all' ? 'chip-selected' : ''}`}
              onClick={() => setCat('all')}
            >
              {t('Tutti')}
            </button>
            {EXERCISE_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`chip whitespace-nowrap !py-1.5 !text-xs ${cat === c.id ? 'chip-selected' : ''}`}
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
              className="card flex w-full flex-col items-start gap-1 p-3 text-left transition-transform active:scale-[0.99] hover:border-primary"
              onClick={() => {
                onSelect(item)
                onClose()
              }}
            >
              <div className="flex w-full items-start justify-between gap-2">
                <span className="text-sm font-semibold">{item.name}</span>
                <Badge className="shrink-0 border border-outline-variant bg-surface text-[11px] font-medium">
                  {item.equipment}
                </Badge>
              </div>
              <div className="flex flex-wrap gap-2 text-xs text-on-surface-variant">
                {item.defaultSets && item.defaultReps && (
                  <span>
                    {item.defaultSets} × {item.defaultReps}
                  </span>
                )}
                {item.suggestedLoad && <span className="font-medium text-on-surface">{item.suggestedLoad}</span>}
                {item.defaultRest && <span>Rec {item.defaultRest}</span>}
              </div>
              {item.notes && <p className="line-clamp-1 text-[11px] italic text-on-surface-variant">{item.notes}</p>}
            </button>
          </li>
        ))}
        {!list.length && <p className="p-4 text-center text-sm text-on-surface-variant">{t('Nessun esercizio trovato.')}</p>}
      </ul>
    </Sheet>
  )
}

// ---------- editor ----------
interface EditorProps {
  open: boolean
  initial: WorkoutSession | null
  onClose: () => void
  /** `newSheet`: scheda presa dalla libreria e messa in un posto libero (da salvare insieme all'allenamento) */
  onSave: (s: WorkoutSession, newSheet?: StrengthSheet) => void
  suggestions: string[]
  templates?: WorkoutTemplate[]
  onDeleteTemplate?: (id: string) => void
  sheets?: StrengthSheet[]
}

export function WorkoutEditor({ open, initial, onClose, onSave, suggestions, templates, onDeleteTemplate, sheets }: EditorProps) {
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
          templates={templates}
          onDeleteTemplate={onDeleteTemplate}
          sheets={sheets}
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

/** Editor dei blocchi per fase. `interval`: corsa a intervalli (Warm up · Main set · Cool down con ripetute, distanza, passo, recupero). */
export function BlocksEditor({ blocks, onChange, interval = false }: { blocks: WorkoutBlock[]; onChange: (b: WorkoutBlock[]) => void; interval?: boolean }) {
  const [pickerPhase, setPickerPhase] = useState<WorkoutBlock['phase'] | null>(null)

  const patchBlock = (id: string, p: Partial<WorkoutBlock>) =>
    onChange(blocks.map((b) => (b.id === id ? { ...b, ...p } : b)))

  const addBlock = (phase: WorkoutBlock['phase']) => {
    const newId = uid('b-')
    onChange([...blocks, { id: newId, phase, title: interval ? t(INTERVAL_PHASES[phase]) : '' }])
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
    onChange([...blocks, a, { id: uid('b-'), phase, title: '', supersetId: id }])
    setTimeout(() => document.getElementById(`block-${a.id}`)?.querySelector<HTMLInputElement>('input')?.focus(), 150)
  }

  /** Unisce il blocco al precedente (della stessa fase) in un superset, oppure lo separa. */
  const toggleSuperset = (phase: WorkoutBlock['phase'], blockId: string) => {
    const list = blocks.filter((b) => b.phase === phase)
    const i = list.findIndex((b) => b.id === blockId)
    if (i < 1) return
    const cur = list[i]
    const prev = list[i - 1]
    if (cur.supersetId && cur.supersetId === prev.supersetId) {
      onChange(blocks.map((b) => (b.id === cur.id ? { ...b, supersetId: undefined } : b)))
      return
    }
    const id = prev.supersetId ?? uid('ss-')
    onChange(blocks.map((b) => (b.id === prev.id || b.id === cur.id ? { ...b, supersetId: id } : b)))
  }

  const addFromLibrary = (phase: WorkoutBlock['phase'], item: ExerciseItem) => {
    const newId = uid('b-')
    onChange([
      ...blocks,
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
    ])
    setTimeout(() => {
      const el = document.getElementById(`block-${newId}`)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      }
    }, 200)
  }

  return (
    <>
      {PHASE_ORDER.map((ph) => (
        <div key={ph} className="space-y-2">
          <p className="label">{t((interval ? INTERVAL_PHASES : PHASES)[ph])}</p>
          {blocks
            .filter((b) => b.phase === ph)
            .map((b, bi, arr) => (
              <div
                key={b.id}
                id={`block-${b.id}`}
                className={`space-y-2.5 rounded-2xl border bg-surface p-3 transition-colors focus-within:border-primary ${b.supersetId ? 'border-primary border-l-4' : 'border-outline-variant'}`}
              >
                {!interval && bi > 0 && (
                  <button
                    type="button"
                    className="flex items-center gap-1 text-[11px] font-semibold text-primary"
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
                    placeholder={interval ? t('es. Ripetute') : t('Nome esercizio')}
                    aria-label={interval ? t('Nome della serie') : t('Nome esercizio')}
                    onChange={(e) => patchBlock(b.id, { title: e.target.value })}
                  />
                  <button
                    type="button"
                    className="icon-btn !text-error shrink-0"
                    aria-label={t('Rimuovi blocco')}
                    onClick={() => onChange(blocks.filter((x) => x.id !== b.id))}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                {interval ? (
                <div className="grid grid-cols-2 gap-2">
                  <label className="block min-w-0">
                    <span className="text-[11px] font-semibold text-on-surface-variant block truncate">{t('Ripetute')}</span>
                    <input
                      className="input !py-2 min-w-0"
                      value={b.sets ?? ''}
                      placeholder="6"
                      onChange={(e) => patchBlock(b.id, { sets: e.target.value })}
                    />
                  </label>
                  <label className="block min-w-0">
                    <span className="text-[11px] font-semibold text-on-surface-variant block truncate">{t('Distanza')}</span>
                    <input
                      className="input !py-2 min-w-0"
                      value={b.distance ?? ''}
                      placeholder="800 m"
                      onChange={(e) => patchBlock(b.id, { distance: e.target.value })}
                    />
                  </label>
                  <label className="block min-w-0">
                    <span className="text-[11px] font-semibold text-on-surface-variant block truncate">{t('Passo')}</span>
                    <input
                      className="input !py-2 min-w-0"
                      value={b.pace ?? ''}
                      placeholder="4:20 /km"
                      onChange={(e) => patchBlock(b.id, { pace: e.target.value })}
                    />
                  </label>
                  <label className="block min-w-0">
                    <span className="text-[11px] font-semibold text-on-surface-variant block truncate">{t('Recupero')}</span>
                    <input
                      className="input !py-2 min-w-0"
                      value={b.rest ?? ''}
                      placeholder="2' trotando"
                      onChange={(e) => patchBlock(b.id, { rest: e.target.value })}
                    />
                  </label>
                  <label className="col-span-2 block min-w-0">
                    <span className="text-[11px] font-semibold text-on-surface-variant block truncate">{t('Durata')}</span>
                    <input
                      className="input !py-2 min-w-0"
                      value={b.duration ?? ''}
                      placeholder="15'"
                      onChange={(e) => patchBlock(b.id, { duration: e.target.value })}
                    />
                  </label>
                </div>

                ) : (
                <div className="grid grid-cols-2 gap-2">
                  <label className="block min-w-0">
                    <span className="text-[11px] font-semibold text-on-surface-variant block truncate">{t('Serie')}</span>
                    <input
                      className="input !py-2 min-w-0"
                      value={b.sets ?? ''}
                      placeholder="4"
                      onChange={(e) => patchBlock(b.id, { sets: e.target.value })}
                    />
                  </label>
                  <label className="block min-w-0">
                    <span className="text-[11px] font-semibold text-on-surface-variant block truncate">{t('Ripetizioni')}</span>
                    <input
                      className="input !py-2 min-w-0"
                      value={b.reps ?? ''}
                      placeholder="6"
                      onChange={(e) => patchBlock(b.id, { reps: e.target.value })}
                    />
                  </label>

                  <label className="col-span-2 block min-w-0">
                    <span className="text-[11px] font-semibold text-on-surface-variant block truncate">{t('Carico / Impostazioni')}</span>
                    <input
                      className="input !py-2 min-w-0"
                      value={b.load ?? ''}
                      placeholder={t('es. Manubri da 12 kg, Bilanciere 40 kg')}
                      onChange={(e) => patchBlock(b.id, { load: e.target.value })}
                    />
                  </label>

                  <label className="block min-w-0">
                    <span className="text-[11px] font-semibold text-on-surface-variant block truncate">{t('Recupero')}</span>
                    <input
                      className="input !py-2 min-w-0"
                      value={b.rest ?? ''}
                      placeholder="90''"
                      onChange={(e) => patchBlock(b.id, { rest: e.target.value })}
                    />
                  </label>
                  <label className="block min-w-0">
                    <span className="text-[11px] font-semibold text-on-surface-variant block truncate">{t('Durata')}</span>
                    <input
                      className="input !py-2 min-w-0"
                      value={b.duration ?? ''}
                      placeholder="20'"
                      onChange={(e) => patchBlock(b.id, { duration: e.target.value })}
                    />
                  </label>
                </div>

                )}

                <label className="block min-w-0">
                  <span className="text-[11px] font-semibold text-on-surface-variant block truncate">{t('Note tecniche esercizio')}</span>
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
          {interval ? (
            <button type="button" className="btn btn-tonal w-full !py-2.5 !text-xs" onClick={() => addBlock(ph)}>
              <CirclePlus size={15} />
              {ph === 'main' ? t('Aggiungi un main set') : ph === 'warmup' ? t('Aggiungi al warm up') : t('Aggiungi al cool down')}
            </button>
          ) : (
            <>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-filled flex-1 !py-2.5 !text-xs"
              onClick={() => setPickerPhase(ph)}
            >
              <Dumbbell size={15} />
              {t('Scegli da libreria esercizi')}
            </button>
            <button
              type="button"
              className="btn btn-tonal flex-1 !py-2.5 !text-xs"
              onClick={() => addBlock(ph)}
            >
              <CirclePlus size={15} />
              {t('Esercizio personalizzato')}
            </button>
          </div>
          <button type="button" className="btn btn-tonal w-full !py-2 !text-xs" onClick={() => addSuperset(ph)}>
            <Link2 size={15} />
            {t('Aggiungi superset')}
          </button>
            </>
          )}
        </div>
      ))}


      {!interval && <ExercisePickerSheet
        open={pickerPhase !== null}
        onClose={() => setPickerPhase(null)}
        onSelect={(item) => {
          if (pickerPhase) addFromLibrary(pickerPhase, item)
        }}
      />}
    </>
  )
}

function EditorForm({
  initial,
  onSave,
  onClose,
  suggestions,
  templates,
  onDeleteTemplate,
  sheets,
}: {
  initial: WorkoutSession
  onSave: (s: WorkoutSession, newSheet?: StrengthSheet) => void
  onClose: () => void
  suggestions: string[]
  templates?: WorkoutTemplate[]
  onDeleteTemplate?: (id: string) => void
  sheets?: StrengthSheet[]
}) {
  const [s, setS] = useState<WorkoutSession>(initial)
  const [tplOpen, setTplOpen] = useState(false)
  const [libPick, setLibPick] = useState<StrengthSheet | null>(null)
  const [showSug, setShowSug] = useState(false)
  const sug = useMemo(() => {
    const q = s.title.trim().toLowerCase()
    return suggestions.filter((x) => x.toLowerCase().includes(q) && x.toLowerCase() !== q).slice(0, 5)
  }, [s.title, suggestions])

  const valid = s.title.trim().length > 0
  const library = (templates ?? []).filter((x) => x.discipline === 'potenziamento')
  const freeSlot = libPick ? libPick.slot : (SHEET_SLOTS.find((n) => !sheets?.some((x) => x.slot === n)))

  return (
    <div className="space-y-4 pb-2 w-full max-w-full overflow-x-hidden">
      {/* «Da modello»: solo su un allenamento ancora vuoto (non sovrascrive nulla) */}
      {(templates?.length ?? 0) > 0 && s.blocks.length === 0 && !s.title.trim() && (
        <button type="button" className="btn btn-tonal w-full" onClick={() => setTplOpen(true)}>
          <BookMarked size={16} />{t('Da modello')}
        </button>
      )}
      <TemplatePickerSheet open={tplOpen} templates={templates ?? []} onPick={(tpl) => setS(applyTemplate(s, tpl))} onDelete={onDeleteTemplate} onClose={() => setTplOpen(false)} />
      <div className="relative">
        <TextField
          label={t('Titolo')}
          value={s.title}
          placeholder={t('es. Forza funzionale & Core')}
          onChange={(e) => setS({ ...s, title: e.target.value })}
          onFocus={() => setShowSug(true)}
          onBlur={() => setTimeout(() => setShowSug(false), 250)}
        />
        {showSug && sug.length > 0 && (
          <ul className="card absolute inset-x-0 top-full z-10 mt-1 overflow-hidden shadow-2">
            {sug.map((x) => (
              <li key={x}>
                <button
                  type="button"
                  className="w-full px-3.5 py-2.5 text-left text-body-medium text-on-surface"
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

      <TextField
        type="date"
        label={t('Data')}
        value={s.date}
        onChange={(e) => e.target.value && setS({ ...s, date: e.target.value })}
      />

      <SelectField
        label={t('Disciplina')}
        value={s.discipline}
        onChange={(e) => {
          const k = e.target.value as Discipline
          const currentTitle = s.title.trim()
          const isGenericTitle = !currentTitle || Object.values(DISCIPLINES).some((d) => currentTitle === t(d.label) || currentTitle === d.label)
          setS({ ...s, discipline: k, title: isGenericTitle ? t(DISCIPLINES[k].label) : s.title })
        }}
      >
        {DISCIPLINE_ORDER.map((k) => <option key={k} value={k}>{t(DISCIPLINES[k].label)}</option>)}
      </SelectField>

      {isFondo(s.discipline) && (
        <div className="space-y-2" data-testid="run-target">
          <span className="label">{t('Obiettivo (facoltativo)')}</span>
          <div className="grid grid-cols-3 gap-2">
            {([['distance', 'Distanza', '12 km'], ['duration', 'Durata', "60'"], ['pace', 'Passo', '5:30 /km']] as const).map(([k, label, ph]) => (
              <TextField key={k} label={t(label)} value={s.target?.[k] ?? ''} placeholder={ph}
                onChange={(e) => setS({ ...s, target: { ...s.target, [k]: e.target.value } })} />
            ))}
          </div>
        </div>
      )}

      {s.discipline === 'potenziamento' && (
        <div className="space-y-3" data-testid="session-sheets">
          <SheetPicker label={t('Schede (anche più di una)')} value={s.sheetSlots ?? []}
            options={SHEET_SLOTS.map((n) => ({ slot: n, name: libPick?.slot === n ? libPick.name : sheets?.find((x) => x.slot === n)?.name }))}
            onChange={(v) => { if (libPick && !v.includes(libPick.slot)) setLibPick(null); setS({ ...s, sheetSlots: v.length ? v : undefined }) }} />
          {library.length > 0 && (
            <SelectField label={t('Aggiungi dalla libreria')} helper={t('Va in un posto libero tra le schede.')} value={libPick ? libPick.id : ''}
              onChange={(e) => {
                const v = e.target.value
                const slot = freeSlot
                const tpl = library.find((x) => `tpl:${x.id}` === v)
                const rest = (s.sheetSlots ?? []).filter((n) => n !== libPick?.slot)
                if (!tpl || !slot) { setLibPick(null); setS({ ...s, sheetSlots: rest.length ? rest : undefined }); return }
                setLibPick({ ...sheetFromTemplate(tpl, slot), id: `tpl:${tpl.id}` })
                setS({ ...s, sheetSlots: parseSlots([...rest, slot]) })
              }}>
              <option value="">{t('Nessuna')}</option>
              {library.map((x) => <option key={x.id} value={`tpl:${x.id}`} disabled={!freeSlot && libPick?.id !== `tpl:${x.id}`}>{x.name}</option>)}
            </SelectField>
          )}
        </div>
      )}

      {s.discipline === 'corsa_intervalli' && <BlocksEditor blocks={s.blocks} onChange={(blocks) => setS({ ...s, blocks })} interval />}
      {s.discipline === 'potenziamento' && <BlocksEditor blocks={s.blocks} onChange={(blocks) => setS({ ...s, blocks })} />}
      <TextArea
        label={t('Note tecniche del coach')}
        value={s.coachNotes}
        placeholder={t('Obiettivi della sessione, raccomandazioni per il gruppo o per l’atleta…')}
        onChange={(e) => setS({ ...s, coachNotes: e.target.value })}
      />

      <div className="flex gap-2 pt-1">
        <button type="button" className="btn btn-tonal flex-1" onClick={onClose}>
          {t('Annulla')}
        </button>
        <button
          type="button"
          className="btn btn-filled flex-1"
          disabled={!valid}
          onClick={() => {
            onSave({
              ...s,
              title: s.title.trim(),
              blocks: s.discipline === 'fondo_lento' || s.discipline === 'fondo_veloce' || s.discipline === 'fondo_progressivo' ? [] : cleanSupersets(s.blocks.filter((b) => b.title.trim() || b.notes || b.duration || b.load || b.distance || b.pace || b.sets)),
              target: isFondo(s.discipline) ? parseTarget(s.target) : undefined,
              sheetSlots: s.discipline === 'potenziamento' ? parseSlots(s.sheetSlots) : undefined,
            }, s.discipline === 'potenziamento' && libPick && s.sheetSlots?.includes(libPick.slot) ? { ...libPick, id: `sheet-${libPick.slot}` } : undefined)
            onClose()
          }}
        >
          {t('Salva')}
        </button>
      </div>

    </div>
  )
}

// ---------- feedback post-allenamento ----------
export function FeedbackSheet({
  s,
  onClose,
  onSave,
  defaultDurationMin,
  sheets,
}: {
  s: WorkoutSession | null
  sheets?: StrengthSheet[]
  onClose: () => void
  onSave: (status: SessionStatus, fb: WorkoutFeedback | null) => void
  defaultDurationMin?: number
}) {
  return (
    <Sheet open={!!s} onClose={onClose} title={t('Com’è andata?')}>
      {s && <FeedbackForm key={s.id} s={s} onSave={onSave} onClose={onClose} defaultDurationMin={defaultDurationMin} sheets={sheets} />}
    </Sheet>
  )
}

function FeedbackForm({
  s,
  onSave,
  onClose,
  defaultDurationMin,
  sheets,
}: {
  s: WorkoutSession
  onSave: (status: SessionStatus, fb: WorkoutFeedback | null) => void
  onClose: () => void
  defaultDurationMin?: number
  sheets?: StrengthSheet[]
}) {
  const fb = s.feedback
  const [doneSlots, setDoneSlots] = useState<SheetSlot[]>(fb?.sheetSlots ?? s.chosenSlots ?? [])
  const askSheet = s.discipline === 'potenziamento' && !s.sheetSlots?.length && (sheets?.length ?? 0) > 0
  const [status, setStatus] = useState<SessionStatus>(s.status === 'planned' ? 'done' : s.status)
  const [dur, setDur] = useState((fb?.durationMin ?? defaultDurationMin)?.toString() ?? '')
  const [rpe, setRpe] = useState<number | undefined>(fb?.rpe)
  const [feel, setFeel] = useState(fb?.feel)
  const [comment, setComment] = useState(fb?.comment ?? '')
  const run = isRun(s.discipline) || isGoal(s.discipline) // la gara: distanza, tempo e passo come una corsa
  const [km, setKm] = useState(fb?.distanceKm?.toString() ?? '')
  const [pace, setPace] = useState(fb?.avgPace ?? '')
  const skipped = status === 'skipped'
  const [phases, setPhases] = useState(fb?.phases)
  const [splits, setSplits] = useState(fb?.splits)
  const [fromStravaFlag, setFromStravaFlag] = useState(!!fb?.strava)
  const [stravaOn, setStravaOn] = useState(false)
  const [stravaOpen, setStravaOpen] = useState(false)
  const stravaAllowed = useEngine().stravaAllowed()
  useEffect(() => { if (stravaAllowed) void stravaAvailable().then(setStravaOn); else setStravaOn(false) }, [stravaAllowed])
  const fromStrava = (p: StravaPick) => {
    if (run && p.distanceKm !== undefined) setKm(String(p.distanceKm))
    if (p.durationMin !== undefined) setDur(String(p.durationMin))
    if (run && p.avgPace) setPace(p.avgPace)
    setPhases(p.phases && Object.keys(p.phases).length ? Object.fromEntries(Object.entries(p.phases).map(([k, v]) => [k, { ...v, strava: true }])) : undefined)
    setSplits(p.splits)
    setFromStravaFlag(true)
  }

  const save = () => {
    onSave(status, {
      phases: skipped ? undefined : phases,
      splits: skipped || !fromStravaFlag ? undefined : splits,
      strava: skipped || !fromStravaFlag ? undefined : true,
      durationMin: skipped ? undefined : parseNum(dur),
      distanceKm: skipped ? undefined : run ? parseNum(km) : fb?.distanceKm,
      avgPace: skipped ? undefined : run ? pace.trim() || undefined : fb?.avgPace,
      ...(askSheet && !skipped && doneSlots.length ? { sheetSlots: doneSlots } : {}),
      rpe: skipped ? undefined : rpe,
      feel,
      comment: comment.trim() || undefined,
      loggedAt: '',
    })
    onClose()
  }

  return (
    <div className="space-y-4 pb-2">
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
          {askSheet && (
            <SheetPicker label={t('Quali schede hai fatto?')} testId="fb-sheet-picker" value={doneSlots} options={(sheets ?? []).map((x) => ({ slot: x.slot, name: x.name }))} onChange={setDoneSlots} />
          )}
          {run && (
            <div className="space-y-2" data-testid="run-feedback">
              {(s.target?.distance || s.target?.duration || s.target?.pace) && <RunTargetView target={s.target} />}
              {stravaOn && (
                <>
                  <button type="button" className="btn btn-tonal w-full" onClick={() => setStravaOpen(true)}><StravaLogo className="h-4" />{t('Compila da Strava')}</button>
                  <StravaPicker open={stravaOpen} date={s.date} run all={isGoal(s.discipline)} plan={plannedKm(s)} interval={s.discipline === 'corsa_intervalli'} onClose={() => setStravaOpen(false)} onPick={fromStrava} />
                </>
              )}
              {fromStravaFlag && <p className="text-body-small text-on-surface-variant"><StravaBadge /> {t('Distanza, durata e passo vengono da Strava.')}</p>}
              {splits && fromStravaFlag && <SplitsList splits={splits} />}
              {phases && <PhasesLine phases={phases} />}
              <div className="grid grid-cols-2 gap-2">
                <TextField label={t('Distanza (km)')} inputMode="decimal" value={km} placeholder="10" onChange={(e) => { setKm(e.target.value); setFromStravaFlag(false) }} />
                <TextField label={t('Passo medio al km')} value={pace} placeholder="5:30 /km" onChange={(e) => { setPace(e.target.value); setFromStravaFlag(false) }} />
              </div>
            </div>
          )}
          {!run && stravaOn && (
            <>
              <button type="button" className="btn btn-tonal w-full" onClick={() => setStravaOpen(true)}><StravaLogo className="h-4" />{t('Compila da Strava')}</button>
              <StravaPicker open={stravaOpen} date={s.date} run={false} interval={false} onClose={() => setStravaOpen(false)} onPick={fromStrava} />
              {fromStravaFlag && <p className="text-body-small text-on-surface-variant"><StravaBadge /> {t('La durata viene da Strava.')}</p>}
            </>
          )}
          <div className="grid grid-cols-2 gap-2">
            <TextField label={t('Durata (min)')} inputMode="decimal" value={dur} onChange={(e) => { setDur(e.target.value); setFromStravaFlag(false) }} />
            <TextField
              type="number"
              min={1}
              max={10}
              label={t('Sforzo (RPE 1-10)')}
              placeholder="1-10"
              value={rpe ?? ''}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10)
                setRpe(Number.isFinite(v) ? Math.min(10, Math.max(1, v)) : undefined)
              }}
            />
          </div>
          <div>
            <span className="label">{t('Sforzo percepito (RPE)')}</span>
            <div className="grid grid-cols-5 gap-2">
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={rpe === n}
                  onClick={() => setRpe(rpe === n ? undefined : n)}
                  className={`chip justify-center !px-0 ${rpe === n ? 'chip-selected' : ''}`}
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
              className={`chip ${feel === f.id ? 'chip-selected' : ''}`}
            >
              <span aria-hidden>{f.emoji}</span>
              {t(f.label)}
            </button>
          ))}
        </div>
      </div>
      <TextArea
        label={t('Commento per il coach')}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder={t('Come ti sei sentito, carichi usati, affaticamento, dettagli utili…')}
      />
      <div className="flex gap-2">
        <button type="button" className="btn btn-tonal flex-1" onClick={onClose}>
          {t('Annulla')}
        </button>
        <button type="button" className="btn btn-filled flex-1" onClick={save}>
          {t('Salva')}
        </button>
      </div>
    </div>
  )
}
