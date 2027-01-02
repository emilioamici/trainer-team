import { addDays, diffDays, weekStart } from './dates'
import type { WorkoutBlock, WorkoutSession } from '../types'

/**
 * Pesi usati in palestra («Avvia allenamento»): a fine serie l'atleta inserisce il carico, l'app ricorda l'ultimo per ogni esercizio
 * e lo scrive nel foglio del coach, nelle colonne «CARICHI UTILIZZATI DAL CLIENTE» (1° sett … 10° sett) della riga dell'esercizio.
 * Regole del coach (in fondo al foglio): carico nella colonna della settimana; macchine e bilancieri carico totale, manubri il singolo.
 */

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim()
export const loadKey = (title: string) => norm(title)

/** Ultimi pesi per esercizio (uno per serie), con la data della seduta. */
export type LoadMemory = Record<string, { kg: (number | null)[]; date: string }>

/** «40», «42,5 kg», «40 / 45 / 50», «12x2» → [40], [42.5], [40, 45, 50], [12]. */
export const parseKgList = (raw: unknown): number[] => {
  if (typeof raw === 'number') return Number.isFinite(raw) && raw > 0 ? [raw] : []
  if (typeof raw !== 'string') return []
  return raw.split(/[/;|]|\s-\s/).map((p) => {
    const m = p.replace(',', '.').match(/\d+(?:\.\d+)?/)
    return m ? +m[0] : NaN
  }).filter((n) => Number.isFinite(n) && n > 0)
}

export const fmtKg = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100).replace('.', ','))

/** Valore della cella: un numero se tutte le serie hanno lo stesso peso, altrimenti «40 / 42,5 / 45». Nessun peso: null. */
export const cellValue = (kgs: (number | null | undefined)[]): number | string | null => {
  const list = kgs.filter((x): x is number => typeof x === 'number' && x > 0)
  if (!list.length) return null
  if (list.every((x) => x === list[0])) return list[0]
  return list.map(fmtKg).join(' / ')
}

/** Primo giorno di palestra del programma: la «1° sett» del foglio è la sua settimana. */
export const firstGymDate = (sessions: WorkoutSession[]): string | null => {
  const d = sessions.filter((s) => s.discipline === 'potenziamento' && (s.sheetRow || s.id.startsWith('sheet-'))).map((s) => s.date).sort()[0]
  return d ?? null
}

/** Settimana del programma (0 = 1° sett), contata a calendario dal lunedì della prima palestra: una seduta saltata lascia la sua colonna vuota. */
export const weekIndex = (date: string, first: string): number => Math.floor(diffDays(weekStart(date), weekStart(first)) / 7)

/** Peso da proporre per una serie: l'ultimo di questa seduta per l'esercizio, poi il più recente tra dispositivo e foglio, poi il carico del coach. */
export const suggestKg = (
  b: WorkoutBlock, set: number, mem: LoadMemory, opts: { first?: string | null; current?: (number | null)[] } = {},
): number | undefined => {
  const cur = opts.current ?? []
  for (let i = set - 2; i >= 0; i--) if (typeof cur[i] === 'number') return cur[i]!
  const pick = (list: (number | null)[]) => list[set - 1] ?? [...list].reverse().find((x): x is number => typeof x === 'number') ?? undefined
  const local = mem[loadKey(b.title)]
  // dal foglio: l'ultima settimana compilata
  let sheet: { kg: number[]; date: string } | null = null
  const loads = b.loads ?? []
  for (let w = loads.length - 1; w >= 0; w--) {
    const kg = parseKgList(loads[w])
    if (kg.length) { sheet = { kg, date: opts.first ? addDays(weekStart(opts.first), w * 7) : '' }; break }
  }
  const best = local && (!sheet || local.date >= sheet.date) ? local.kg : sheet?.kg
  const v = best ? pick(best) : undefined
  if (typeof v === 'number') return v
  const coach = parseKgList(b.load)
  return coach.length ? coach[0] : undefined
}

/** Pesi di una seduta: chiave «blockId:serie». */
export type SetWeights = Record<string, number | null>
export const setKey = (blockId: string, set: number) => `${blockId}:${set}`

/** Pesi di un esercizio, in ordine di serie. */
export const weightsOf = (w: SetWeights, b: WorkoutBlock, sets: number): (number | null)[] =>
  Array.from({ length: sets }, (_, i) => w[setKey(b.id, i + 1)] ?? null)

/** Aggiorna la memoria con i pesi della seduta (solo esercizi con almeno un peso). */
export const rememberLoads = (mem: LoadMemory, entries: { block: WorkoutBlock; kg: (number | null)[] }[], date: string): LoadMemory => {
  const next = { ...mem }
  for (const e of entries) if (e.kg.some((x) => typeof x === 'number')) next[loadKey(e.block.title)] = { kg: e.kg, date }
  return next
}

/** Una cella da scrivere nel foglio palestra. */
export interface LoadCell { sheet: string; row: number; col: number; value: number | string }

/** Celle del foglio per i pesi di una seduta: colonna della settimana, riga dell'esercizio. */
export const loadCells = (
  sheetName: string, entries: { block: WorkoutBlock; kg: (number | null)[] }[], date: string, first: string | null,
): { cells: LoadCell[]; outOfRange: boolean } => {
  const cells: LoadCell[] = []
  let outOfRange = false
  const w = first ? weekIndex(date, first) : 0
  for (const e of entries) {
    const b = e.block
    const v = cellValue(e.kg)
    if (v === null || !b.sheetRow || b.weekCol === undefined) continue
    if (w < 0 || w >= (b.weeks ?? 0)) { outOfRange = true; continue }
    cells.push({ sheet: sheetName, row: b.sheetRow, col: b.weekCol + w, value: v })
  }
  return { cells, outOfRange }
}

/** 0 → A, 9 → J, 18 → S. */
export const colLetter = (i: number): string => {
  let s = ''
  let n = i + 1
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26) }
  return s
}

/** Esercizi a cui chiedere il peso: quelli a ripetizioni (non a tempo). */
export const wantsWeight = (b: WorkoutBlock) => !b.duration && !/^\s*\d+\s*(?:''|"|'|s|sec|min)\s*$/i.test(b.reps ?? '')
