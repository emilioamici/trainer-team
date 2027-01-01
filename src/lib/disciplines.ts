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

/** Schede da fare (anche più di una): quelle assegnate dal coach, altrimenti quelle scelte dall'atleta (prima o nel feedback). */
export const sheetSlotsOf = (s: WorkoutSession): SheetSlot[] => {
  if (s.discipline !== 'potenziamento') return []
  const pick = (x?: SheetSlot[]) => (x?.length ? x : undefined)
  return pick(s.sheetSlots) ?? pick(s.chosenSlots) ?? pick(s.feedback?.sheetSlots) ?? []
}
/** Le schede da fare, nell'ordine dei posti (es. attivazione, giorno 1, scarico); `slot` senza scheda salvata: solo il numero. */
export const sheetsOf = (s: WorkoutSession, sheets: StrengthSheet[] | undefined): { slot: SheetSlot; sheet?: StrengthSheet }[] =>
  sheetSlotsOf(s).map((slot) => ({ slot, sheet: sheets?.find((x) => x.slot === slot) }))
/** Blocchi per il timer: quelli dell'allenamento più quelli delle schede da fare. */
export const timerBlocksOf = (s: WorkoutSession, sheets: StrengthSheet[] | undefined): WorkoutBlock[] => [...s.blocks, ...sheetsOf(s, sheets).flatMap((x) => x.sheet?.blocks ?? [])]
/** «Scheda 1 · Attivazione + Scheda 2 · Giorno 1». */
export const sheetsLabel = (list: { slot: SheetSlot; sheet?: StrengthSheet }[]): string =>
  list.map((x) => `${t('Scheda {n}', { n: x.slot })}${x.sheet ? ` · ${x.sheet.name}` : ''}`).join(' + ')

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
  if (s.discipline === 'potenziamento') for (const n of s.sheetSlots ?? []) extra.push({ id: `${s.id}-sheet-${n}`, phase: 'main', title: t('Scheda {n}', { n }) })
  return [...extra, ...s.blocks]
}
