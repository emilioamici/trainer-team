import { parseSlots } from './db'
import type { SheetSlot, WorkoutSession } from '../types'

/**
 * Dati delle sedute del Google Sheet del coach che il foglio non ha una colonna per tenere: le schede di potenziamento
 * (quelle impostate con «Modifica», quelle scelte prima di allenarsi e quelle dette nel feedback).
 * Si tengono sul dispositivo e in un JSON su Drive (_duoDB/training-plan), così sopravvivono alla rilettura del foglio
 * e valgono su tutti i dispositivi. Chiave: data + allenamento previsto (non la riga, che cambia se il coach ne inserisce una).
 */
export interface SheetExtra { sheetSlots?: SheetSlot[]; chosenSlots?: SheetSlot[]; doneSlots?: SheetSlot[]; updatedAt: string }
export interface SheetExtras { schemaVersion: 1; spreadsheetId: string; items: Record<string, SheetExtra> }

export const emptyExtras = (spreadsheetId: string): SheetExtras => ({ schemaVersion: 1, spreadsheetId, items: {} })

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')
export const extraKey = (s: Pick<WorkoutSession, 'date' | 'title'>) => `${s.date}|${norm(s.title)}`
const isSheetSession = (s: WorkoutSession) => !!s.sheetRow || s.id.startsWith('sheet-')

type Fields = Omit<SheetExtra, 'updatedAt'>
const fieldsOf = (s: WorkoutSession): Fields => ({ sheetSlots: parseSlots(s.sheetSlots), chosenSlots: parseSlots(s.chosenSlots), doneSlots: parseSlots(s.feedback?.sheetSlots) })
const sameList = (a?: SheetSlot[], b?: SheetSlot[]) => (a ?? []).join(',') === (b ?? []).join(',')
const sameFields = (a: Fields, b: Fields) => sameList(a.sheetSlots, b.sheetSlots) && sameList(a.chosenSlots, b.chosenSlots) && sameList(a.doneSlots, b.doneSlots)
const clean = (f: Fields, updatedAt: string): SheetExtra => ({
  ...(f.sheetSlots ? { sheetSlots: f.sheetSlots } : {}), ...(f.chosenSlots ? { chosenSlots: f.chosenSlots } : {}), ...(f.doneSlots ? { doneSlots: f.doneSlots } : {}), updatedAt,
})

export const parseExtras = (raw: unknown, spreadsheetId: string): SheetExtras => {
  const r = raw as { spreadsheetId?: unknown; items?: unknown } | null
  if (!r || typeof r !== 'object' || r.spreadsheetId !== spreadsheetId || !r.items || typeof r.items !== 'object') return emptyExtras(spreadsheetId)
  const items: Record<string, SheetExtra> = {}
  for (const [k, v] of Object.entries(r.items as Record<string, unknown>)) {
    if (!v || typeof v !== 'object') continue
    const x = v as Record<string, unknown>
    items[k] = clean({ sheetSlots: parseSlots(x.sheetSlots), chosenSlots: parseSlots(x.chosenSlots), doneSlots: parseSlots(x.doneSlots) }, typeof x.updatedAt === 'string' ? x.updatedAt : '')
  }
  return { schemaVersion: 1, spreadsheetId, items }
}

/** Unione di due copie (dispositivo e Drive): per ogni seduta vince la modifica più recente. */
export const mergeExtras = (a: SheetExtras, b: SheetExtras): SheetExtras => {
  const items = { ...a.items }
  for (const [k, v] of Object.entries(b.items)) if (!items[k] || v.updatedAt > items[k].updatedAt) items[k] = v
  return { ...a, items }
}
export const sameExtras = (a: SheetExtras, b: SheetExtras) => JSON.stringify(Object.entries(a.items).sort()) === JSON.stringify(Object.entries(b.items).sort())

/** Dopo una modifica nell'app: segna le sedute del foglio le cui schede sono cambiate. */
export const stampExtras = (prev: WorkoutSession[], next: WorkoutSession[], extras: SheetExtras, now: string): SheetExtras => {
  const before = new Map(prev.filter(isSheetSession).map((s) => [s.id, s]))
  let items: Record<string, SheetExtra> | null = null
  for (const s of next) {
    if (!isSheetSession(s)) continue
    const p = before.get(s.id)
    const f = fieldsOf(s)
    if (p ? sameFields(fieldsOf(p), f) : !f.sheetSlots && !f.chosenSlots && !f.doneSlots) continue
    items ??= { ...extras.items }
    items[extraKey(s)] = clean(f, now)
  }
  return items ? { ...extras, items } : extras
}

/** Rimette le schede nelle sedute lette dal foglio (il foglio non le ha). */
export const applyExtras = (sessions: WorkoutSession[], extras: SheetExtras): WorkoutSession[] =>
  sessions.map((s) => {
    if (!isSheetSession(s) || s.discipline !== 'potenziamento') return s
    const x = extras.items[extraKey(s)]
    if (!x || sameFields(fieldsOf(s), x)) return s
    const { sheetSlots: _a, chosenSlots: _b, ...rest } = s
    return {
      ...rest,
      ...(x.sheetSlots ? { sheetSlots: x.sheetSlots } : {}),
      ...(x.chosenSlots ? { chosenSlots: x.chosenSlots } : {}),
      feedback: s.feedback ? (() => { const { sheetSlots: _c, ...fb } = s.feedback!; return x.doneSlots ? { ...fb, sheetSlots: x.doneSlots } : fb })() : s.feedback,
    }
  })
