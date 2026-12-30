import { Dumbbell, Route, Timer, Trophy, Zap, type LucideIcon } from 'lucide-react'
import { T, t } from '../i18n'
import type { Discipline, Feel, Phase, SessionStatus, SheetSlot, StrengthSheet, WorkoutBlock, WorkoutSession } from '../types'

export interface DisciplineInfo {
  label: string
  icon: LucideIcon
  /** classi sui soli token del tema (mai esadecimali) */
  badge: string
  dot: string
  text: string
}

export const DISCIPLINES: Record<Discipline, DisciplineInfo> = {
  fondo_lento: { label: T('Fondo Lento'), icon: Route, badge: 'bg-success-container text-on-success-container', dot: 'bg-success', text: 'text-success' },
  fondo_veloce: { label: T('Fondo Veloce'), icon: Zap, badge: 'bg-error-container text-on-error-container', dot: 'bg-error', text: 'text-error' },
  fondo_progressivo: { label: T('Fondo Progressivo'), icon: Route, badge: 'bg-transfer-container text-on-transfer-container', dot: 'bg-transfer', text: 'text-transfer' },
  corsa_intervalli: { label: T('Corsa Intervalli'), icon: Timer, badge: 'bg-primary-container text-on-primary-container', dot: 'bg-primary', text: 'text-primary' },
  potenziamento: { label: T('Potenziamento'), icon: Dumbbell, badge: 'bg-warning-container text-on-warning-container', dot: 'bg-warning', text: 'text-warning' },
  gara: { label: T('Gara'), icon: Trophy, badge: 'bg-tertiary-container text-on-tertiary-container', dot: 'bg-tertiary', text: 'text-tertiary' },
}

/** Le sole discipline che si possono scegliere; gli altri id restano leggibili (piani già creati) ma non si offrono più. */
export const DISCIPLINE_ORDER: Discipline[] = ['fondo_lento', 'fondo_veloce', 'fondo_progressivo', 'corsa_intervalli', 'potenziamento']

/** Corsa continua («i fondi»): si imposta un obiettivo e si registra il passo medio. */
export const isFondo = (d: Discipline) => d === 'fondo_lento' || d === 'fondo_veloce' || d === 'fondo_progressivo'
export const isRun = (d: Discipline) => isFondo(d) || d === 'corsa_intervalli'
/** Obiettivo (gara): non è un allenamento del coach, lo aggiungono e modificano coach e atleta. */
export const isGoal = (d: Discipline) => d === 'gara'
/** Tipi di obiettivo (per ora solo la gara). */
export const GOAL_KINDS: { id: Discipline; label: string }[] = [{ id: 'gara', label: T('Gara') }]

/** Scheda da fare: quella assegnata dal coach, altrimenti quella scelta dall'atleta (prima o nel feedback). */
export const sheetSlotOf = (s: WorkoutSession): SheetSlot | undefined =>
  s.discipline === 'potenziamento' ? s.sheet ?? s.chosenSheet ?? s.feedback?.sheet : undefined
export const sheetOf = (s: WorkoutSession, sheets: StrengthSheet[] | undefined): StrengthSheet | undefined => {
  const slot = sheetSlotOf(s)
  return slot ? sheets?.find((x) => x.slot === slot) : undefined
}
/** Blocchi per il timer: quelli dell'allenamento più quelli della scheda da fare. */
export const timerBlocksOf = (s: WorkoutSession, sheets: StrengthSheet[] | undefined): WorkoutBlock[] => [...s.blocks, ...(sheetOf(s, sheets)?.blocks ?? [])]

export const PHASES: Record<Phase, string> = {
  warmup: T('Riscaldamento'),
  main: T('Blocco centrale'),
  cooldown: T('Defaticamento'),
}
/** Nomi delle fasi per la corsa a intervalli (riscaldamento / serie principali / defaticamento). */
export const INTERVAL_PHASES: Record<Phase, string> = { warmup: T('Warm up'), main: T('Main set'), cooldown: T('Cool down') }
export const PHASE_ORDER: Phase[] = ['warmup', 'main', 'cooldown']

export const STATUS_LABEL: Record<SessionStatus, string> = {
  planned: T('Da fare'),
  done: T('Completato'),
  partial: T('Parziale'),
  skipped: T('Saltato'),
}
export const STATUS_BADGE: Record<SessionStatus, string> = {
  planned: 'bg-surface-container-highest text-on-surface-variant',
  done: 'bg-success-container text-on-success-container',
  partial: 'bg-warning-container text-on-warning-container',
  skipped: 'bg-error-container text-on-error-container',
}

export const FEELS: { id: Feel; emoji: string; label: string }[] = [
  { id: 'great', emoji: '🤩', label: T('Fortissimo') },
  { id: 'good', emoji: '😊', label: T('Bene') },
  { id: 'ok', emoji: '😐', label: T('Così così') },
  { id: 'tired', emoji: '😮‍💨', label: T('Stanco') },
  { id: 'bad', emoji: '🤕', label: T('Male') },
]

/** Fasi con il loro nome per la disciplina (Warm up · Main set · Cool down per le ripetute). */
export const phaseNames = (d: Discipline): Record<Phase, string> => (d === 'corsa_intervalli' ? INTERVAL_PHASES : PHASES)

/**
 * I blocchi come si stampano/condividono: per i fondi l'obiettivo diventa un blocco «Obiettivo», per il potenziamento con scheda
 * una riga «Scheda N» (il contenuto della scheda sta nel dettaglio dell'app).
 */
export const printBlocks = (s: WorkoutSession): WorkoutBlock[] => {
  const extra: WorkoutBlock[] = []
  if ((isFondo(s.discipline) || s.discipline === 'gara') && s.target && (s.target.distance || s.target.duration || s.target.pace)) {
    extra.push({ id: `${s.id}-target`, phase: 'main', title: t('Obiettivo'), ...(s.target.distance ? { distance: s.target.distance } : {}), ...(s.target.duration ? { duration: s.target.duration } : {}), ...(s.target.pace ? { pace: s.target.pace } : {}) })
  }
  if (s.discipline === 'potenziamento' && s.sheet) extra.push({ id: `${s.id}-sheet`, phase: 'main', title: t('Scheda {n}', { n: s.sheet }) })
  return [...extra, ...s.blocks]
}
