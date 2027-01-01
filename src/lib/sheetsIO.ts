import type { WorkoutBlock, WorkoutTemplate } from '../types'
import { nowISO } from './dates'
import { parseBlock, MAX_TEMPLATES } from './db'
import { uid } from './ids'
import { parseJsonLoose } from './planIO'
import { T } from '../i18n'

/** Import / export delle schede di potenziamento (gym sheets): un file con tante schede, ognuna con nome, note e blocchi. */
export const SHEETS_FORMAT = 'trainer-team-sheets'
const MAX_SHEET_BLOCKS = 80

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

export const exportSheets = (templates: WorkoutTemplate[]) => ({
  format: SHEETS_FORMAT,
  version: 1,
  exportedAt: nowISO(),
  sheets: templates.filter((x) => x.discipline === 'potenziamento').map((x) => ({ name: x.name, notes: x.coachNotes, blocks: x.blocks.map((b) => ({ ...b, id: undefined })) })),
})

/** Legge un file di schede (anche dentro ``` e con testo attorno, come rispondono le AI): restituisce modelli nuovi, pronti da salvare. */
export const parseSheetsFile = (text: string): { sheets: WorkoutTemplate[]; skipped: number } => {
  let raw: unknown
  try { raw = parseJsonLoose(text) } catch { throw new Error(T('Il file non è un JSON valido.')) }
  const list = Array.isArray(raw) ? raw : isObj(raw) && Array.isArray(raw.sheets) ? raw.sheets : null
  if (!list) throw new Error(T('Non trovo l’elenco "sheets" nel file.'))
  const sheets: WorkoutTemplate[] = []
  let skipped = 0
  for (const item of list.slice(0, MAX_TEMPLATES)) {
    if (!isObj(item)) { skipped++; continue }
    const blocks = (Array.isArray(item.blocks) ? item.blocks.slice(0, MAX_SHEET_BLOCKS) : []).map(parseBlock).filter((b): b is WorkoutBlock => !!b).map((b) => ({ ...b, id: uid('b-') }))
    const name = (typeof item.name === 'string' ? item.name : typeof item.title === 'string' ? item.title : '').trim().slice(0, 80)
    if (!name || blocks.length === 0) { skipped++; continue }
    const notes = typeof item.notes === 'string' ? item.notes : typeof item.coachNotes === 'string' ? item.coachNotes : ''
    sheets.push({ id: uid('tpl-'), name, discipline: 'potenziamento', coachNotes: notes, blocks, updatedAt: nowISO() })
  }
  return { sheets, skipped }
}

/** Schede di potenziamento dentro un file di piano (array "sheets" accanto a "sessions"): quante e quali, senza toccare le sessioni. */
export const extractSheets = (text: string): WorkoutTemplate[] => {
  try {
    const raw = parseJsonLoose(text)
    if (!isObj(raw) || !Array.isArray(raw.sheets)) return []
    return parseSheetsFile(JSON.stringify({ sheets: raw.sheets })).sheets
  } catch { return [] }
}

const EXAMPLE = {
  format: SHEETS_FORMAT, version: 1,
  sheets: [
    {
      name: 'Scheda 1 · Gambe e core', notes: 'Recuperi completi, tecnica prima del carico.',
      blocks: [
        { phase: 'warmup', title: 'Mobilità anche e caviglie', duration: "8'" },
        { phase: 'main', title: 'Back squat', sets: '4', reps: '6', load: '70 kg', rest: "2'" },
        { phase: 'main', title: 'Trazioni', supersetId: 'A', sets: '3', reps: '8', rest: "60''" },
        { phase: 'main', title: 'Plank', supersetId: 'A', sets: '3', duration: "45''", rest: "60''" },
        { phase: 'cooldown', title: 'Stretching', duration: "5'" },
      ],
    },
  ],
}

/** Prompt da incollare in un'AI insieme al file con le schede di palestra. */
export const buildSheetsPrompt = (lang: 'it' | 'en'): string => {
  const example = JSON.stringify(EXAMPLE, null, 2)
  if (lang === 'en') {
    return `You convert gym / strength sheets into a JSON file for the app "Training Plan". I am attaching a file (PDF, Excel, Word, photo, text…) with one or more strength sheets.

GOAL: read the WHOLE file and reply with ONLY valid JSON (no text before or after, no comments, no markdown), in this format:
${example}

RULES
1. One entry in "sheets" per sheet (sheet 1, sheet 2, workout A, day 1…). "name" is short (max 80 characters); "notes" has general notes of the sheet.
2. Block: phase ("warmup" | "main" | "cooldown"), title (exercise name), and only if present in the file (all as text): sets, reps, load, rest, duration, distance, pace, zone, equipment, notes, supersetId (same short text, e.g. "A", on consecutive exercises done as a superset).
3. Keep units and notation as in the file (e.g. "4x6", "70 kg", "90''", "RPE 8"). Never invent data; what does not fit a field goes in the block "notes".
4. Warm-up and cool-down exercises go in "warmup" / "cooldown", the rest in "main".
5. Before replying check: valid JSON, no trailing commas, nothing invented.`
  }
  return `Converti delle schede di palestra / potenziamento in un file JSON per l'app «Training Plan». Ti allego un file (PDF, Excel, Word, foto, testo…) con una o più schede di potenziamento.

OBIETTIVO: leggi TUTTO il file e rispondi con SOLO un JSON valido (nessun testo prima o dopo, nessun commento, niente markdown), in questo formato:
${example}

REGOLE
1. Una voce in "sheets" per ogni scheda (scheda 1, scheda 2, allenamento A, giorno 1…). "name" è breve (max 80 caratteri); "notes" contiene le note generali della scheda.
2. Blocco: phase ("warmup" | "main" | "cooldown"), title (nome dell'esercizio) e, solo se presenti nel file (tutti come testo): sets, reps, load, rest, duration, distance, pace, zone, equipment, notes, supersetId (stesso testo breve, es. "A", su esercizi consecutivi eseguiti in superset).
3. Mantieni unità e notazione del file (es. "4x6", "70 kg", "90''", "RPE 8"). Non inventare dati; ciò che non entra in un campo va in "notes" del blocco.
4. Gli esercizi di riscaldamento e di defaticamento vanno in "warmup" / "cooldown", il resto in "main".
5. Prima di rispondere controlla: JSON valido, niente virgole finali, niente di inventato.`
}
