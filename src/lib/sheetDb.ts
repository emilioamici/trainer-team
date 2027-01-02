import { guessDiscipline, intervalBlocks } from './excelPlan'
import { FEELS } from './disciplines'
import type { Feel, SheetSlot, Split, StrengthSheet, WorkoutBlock, WorkoutFeedback, WorkoutSession } from '../types'

const p2 = (n: number) => String(n).padStart(2, '0')
const txt = (v: unknown): string => (v === null || v === undefined ? '' : String(v)).trim()
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()

const MONTHS: Record<string, number> = {
  gen: 1, gennaio: 1, jan: 1, january: 1, feb: 2, febbraio: 2, february: 2, mar: 3, marzo: 3, march: 3,
  apr: 4, aprile: 4, april: 4, mag: 5, maggio: 5, may: 5, giu: 6, giugno: 6, jun: 6, june: 6,
  lug: 7, luglio: 7, jul: 7, july: 7, ago: 8, agosto: 8, aug: 8, august: 8,
  set: 9, settembre: 9, sep: 9, sept: 9, september: 9, ott: 10, ottobre: 10, oct: 10, october: 10,
  nov: 11, novembre: 11, november: 11, dic: 12, dicembre: 12, dec: 12, december: 12,
}

/** Converte un seriale data di Google Sheets / Excel (giorni dal 1899-12-30) in YYYY-MM-DD. */
export function serialToIso(serial: number): string {
  const ms = Date.UTC(1899, 11, 30) + Math.round(serial) * 86_400_000
  const d = new Date(ms)
  return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`
}

export function parseCellDate(v: unknown, fallbackYear: number): string | undefined {
  if (typeof v === 'number' && Number.isFinite(v) && v > 20_000 && v < 100_000) {
    return serialToIso(v)
  }
  const s = txt(v)
  if (!s) return undefined
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s)
  if (m) return `${m[1]}-${m[2]}-${m[3]}`
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s)
  if (m) return `${m[3]}-${p2(+m[2])}-${p2(+m[1])}`
  // es. "ven 1 gen" o "1 gen"
  m = /(?:\w+\s+)?(\d{1,2})\s+([a-zà-ÿ.]+)/i.exec(s)
  if (m) {
    const mon = MONTHS[norm(m[2]).replace(/\.$/, '')]
    const day = Number(m[1])
    if (mon && day >= 1 && day <= 31) return `${fallbackYear}-${p2(mon)}-${p2(day)}`
  }
  return undefined
}

const distanceOf = (s: string) => {
  const m = /(\d+(?:[.,]\d+)?(?:\s*-\s*\d+(?:[.,]\d+)?)?)\s*km\b/i.exec(s)
  return m ? `${m[1].replace(/\s+/g, '')} km` : undefined
}
const paceOf = (s: string) => {
  const m = /@\s*([0-9]{1,2}['’:][0-9]{2}"?(?:\s*\/\s*[0-9]{1,2}"?)?)/.exec(s)
  return m ? m[1].trim() : undefined
}
const REST = /^(riposo|rest|off|recupero|-+)$/i

/**
 * Stile del foglio, per scrivere i feedback come li vuole il coach.
 * - `classic`: «Allenamento svolto» con km, passo e split; sensazioni libere (Fortissimo · RPE 7/10).
 * - `coach2027`: foglio con le colonne «Q/F/M svolti km». «Allenamento svolto» dice solo l'esito (Svolto / Altro / Non svolto, contati dal RIEPILOGO),
 *   «Sensazioni generali» è un menu a tendina (Molto buone … Molto negative) e l'RPE va nelle note.
 */
export type SheetStyle = 'classic' | 'coach2027'
// basta una delle colonne dei volumi (G «Q previsti km» … N «D+ svolto m»): il foglio va letto almeno fino alla colonna G
export const detectSheetStyle = (header: string[]): SheetStyle => (header.some((c) => /(previst[io]|svolt[io]|verificat[io])\s*(km|m)\b/i.test(c)) ? 'coach2027' : 'classic')

/** Voci del menu a tendina «Sensazioni generali» del foglio 2027. */
export const COACH_FEELS: Record<Feel, string> = { great: 'Molto buone', good: 'Buone', ok: 'Discrete', tired: 'Negative', bad: 'Molto negative' }
const COACH_FEEL_VALUES = new Set(Object.values(COACH_FEELS))
const coachFeelOf = (colE: string): Feel | undefined => {
  const e = norm(colE)
  // le voci più lunghe prima («Molto buone» contiene «buone»)
  return (Object.entries(COACH_FEELS) as [Feel, string][]).sort((a, b) => b[1].length - a[1].length).find(([, l]) => e.startsWith(norm(l)))?.[0]
}

function parseExistingFeedback(colC: string, colD: string, colE: string, colF: string): { status: WorkoutSession['status']; feedback: WorkoutFeedback | null } {
  if (!colC && !colD && !colE && !colF) return { status: 'planned', feedback: null }
  const skipped = /^(saltat|non fatto|non svolt|skip|riposo|rest\b)/i.test(colC)
  const partial = /^(parzial|altro\b)/i.test(colC)
  const status: WorkoutSession['status'] = skipped ? 'skipped' : partial ? 'partial' : 'done'

  const lineKms = [...colC.matchAll(/(?:^|\n)\s*(\d+(?:[.,]\d+)?)\s*km\b/gi)]
  const distanceKm = lineKms.length
    ? Math.round(lineKms.reduce((acc, m) => acc + parseFloat(m[1].replace(',', '.')), 0) * 100) / 100
    : undefined
  const minMatch = /(\d+(?:[.,]\d+)?)\s*(?:'|min\b)/i.exec(colC)
  const paceFromC = />\s*([0-9]{1,2}[':][0-9]{2}"?)\s*avg\b/i.exec(colC)?.[1]
  const avgPace = colD || paceFromC || undefined
  const rpeMatch = /\brpe\s*(\d{1,2})(?:\s*\/\s*10)?/i.exec(colE)
  const feelHit = coachFeelOf(colE) ?? (FEELS.find((f) => norm(colE).includes(norm(f.label)))?.id as Feel | undefined)
  const rpeInNotes = !rpeMatch ? /^rpe\s*(\d{1,2})(?:\s*\/\s*10)?\s*(?:·\s*)?/i.exec(colF) : null
  if (rpeInNotes) colF = colF.slice(rpeInNotes[0].length).trim()
  const rpe = rpeMatch ?? rpeInNotes

  const feedback: WorkoutFeedback = {
    ...(distanceKm !== undefined ? { distanceKm } : {}),
    ...(minMatch && !paceFromC ? { durationMin: parseFloat(minMatch[1].replace(',', '.')) } : {}),
    ...(avgPace ? { avgPace } : {}),
    ...(rpe ? { rpe: Math.min(10, Math.max(1, parseInt(rpe[1], 10))) } : {}),
    ...(feelHit ? { feel: feelHit } : {}),
    ...(colF ? { comment: colF } : {}),
    loggedAt: new Date().toISOString(),
  }
  return { status, feedback }
}

/**
 * Legge il foglio «Programma ...» (es. Programma 2027):
 * - A1: nome atleta (se presente)
 * - riga intestazione: Data | Allenamento previsto | Allenamento svolto | Passi al km | Sensazioni generali | Note per il coach
 */
/**
 * `fixRows`: righe (1-based) del foglio 2027 con «Sensazioni generali» fuori dal menu a tendina. Le ha scritte l'app con lo stile
 * vecchio (a mano Google non lo permette): vanno riscritte nel formato del coach.
 */
export function parseProgramSheet(sheetName: string, rows: unknown[][]): { athleteName: string; sessions: WorkoutSession[]; style: SheetStyle; fixRows: number[] } {
  const yearMatch = /\b(20\d{2})\b/.exec(sheetName)
  const fallbackYear = yearMatch ? Number(yearMatch[1]) : new Date().getFullYear()
  let headerRow = -1
  let colDate = 0
  let colPlan = 1
  let colDone = 2
  let colPace = 3
  let colFeel = 4
  let colNote = 5
  let style: SheetStyle = 'classic'

  for (let r = 0; r < Math.min(10, rows.length); r++) {
    const row = (rows[r] ?? []).map(txt).map(norm)
    const planIdx = row.findIndex((c) => /^allenamento previsto|^allenament|^workout|^programma/.test(c))
    if (planIdx >= 0) {
      headerRow = r
      style = detectSheetStyle(row)
      colPlan = planIdx
      const dIdx = row.findIndex((c) => /^data$|^date$/.test(c))
      if (dIdx >= 0) colDate = dIdx
      const cIdx = row.findIndex((c) => /^allenamento svolto|^svolto|^risultat/.test(c))
      if (cIdx >= 0) colDone = cIdx
      const pIdx = row.findIndex((c) => /^passi|^passo|^pace/.test(c))
      if (pIdx >= 0) colPace = pIdx
      const fIdx = row.findIndex((c) => /^sensazion|^feeling/.test(c))
      if (fIdx >= 0) colFeel = fIdx
      const nIdx = row.findIndex((c) => /^note per il coach|^note|^comment/.test(c))
      if (nIdx >= 0) colNote = nIdx
      break
    }
  }

  const athleteName = headerRow > 0 ? txt(rows[0]?.[0]) : ''
  const sessions: WorkoutSession[] = []
  const now = new Date().toISOString()

  for (let r = Math.max(0, headerRow + 1); r < rows.length; r++) {
    const row = rows[r] ?? []
    const date = parseCellDate(row[colDate], fallbackYear)
    const planned = txt(row[colPlan])
    if (!date || !planned || REST.test(planned)) continue

    const cVal = txt(row[colDone])
    const dVal = txt(row[colPace])
    const eVal = txt(row[colFeel])
    const fVal = txt(row[colNote])
    const { status, feedback } = parseExistingFeedback(cVal, dVal, eVal, fVal)
    const discipline = guessDiscipline(planned)
    const dist = distanceOf(planned)
    const pace = paceOf(planned)
    const rowNumber = r + 1 // 1-based per Google Sheets
    // ripetute: il testo si divide in warm up · main set · cool down (anche più di un main set). Id stabili: il foglio si rilegge a ogni sync.
    const blocks: WorkoutBlock[] = discipline === 'corsa_intervalli'
      ? intervalBlocks(planned).map((b, i) => ({ ...b, id: `sheet-${rowNumber}-b${i + 1}` }))
      : []

    sessions.push({
      id: `sheet-${rowNumber}`,
      date,
      title: planned.length > 80 ? `${planned.slice(0, 77)}…` : planned,
      discipline,
      blocks,
      ...(!blocks.length && (dist || pace) ? { target: { ...(dist ? { distance: dist } : {}), ...(pace ? { pace } : {}) } } : {}),
      coachNotes: planned.length > 80 ? planned : '',
      createdBy: 'coach',
      planUpdatedAt: now,
      status,
      feedback,
      logUpdatedAt: feedback ? now : '',
      updatedAt: now,
      sheetRow: rowNumber,
      sheetName,
    })
  }

  const fixRows = style === 'coach2027'
    ? sessions.filter((x) => { const e = txt(rows[(x.sheetRow ?? 0) - 1]?.[colFeel]); return !!e && !COACH_FEEL_VALUES.has(e) }).map((x) => x.sheetRow!)
    : []
  return { athleteName, sessions, style, fixRows }
}

const GYM_SECTION = /^(attivazione|giorno\s*\d+|scheda\s*\w+|scarico|day\s*\d+|warm\s*up|cool\s*down)$/i
const prettySection = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())

/** Colonne «1° sett», «2° sett»… (carichi utilizzati dal cliente): prima colonna e quante sono, consecutive. */
const weekCols = (cells: string[]): { week?: number; weeks: number } => {
  const isWeek = (c?: string) => !!c && /^\d+\s*[°ª^o]?\s*(sett|week|sett\.)/i.test(norm(c))
  const week = cells.findIndex((c) => isWeek(c))
  if (week < 0) return { weeks: 0 }
  let weeks = 0
  while (isWeek(cells[week + weeks])) weeks++
  return { week, weeks }
}

/** «10-12» scritto dal coach diventa una data per Google Sheets (10 dicembre): torna «10-12». */
const repsText = (raw: unknown, text: string): string => {
  if (typeof raw !== 'number' || raw < 20000 || raw > 80000) return text
  const iso = serialToIso(raw)
  if (!iso) return text
  return `${+iso.slice(8, 10)}-${+iso.slice(5, 7)}`
}

/**
 * Legge il foglio «Palestra ...» (es. Palestra base 2027) con sezioni ATTIVAZIONE, GIORNO 1, GIORNO 2, SCARICO.
 */
export function parseGymSheet(rows: unknown[][]): StrengthSheet[] {
  const sections: { name: string; blocks: WorkoutBlock[] }[] = []
  let cur: { name: string; blocks: WorkoutBlock[] } | null = null
  let cols: { ex: number; sets?: number; reps?: number; rest?: number; load?: number; week?: number; weeks: number } | null = null
  const now = new Date().toISOString()

  for (let r = 0; r < rows.length; r++) {
    const cells = (rows[r] ?? []).map(txt)
    // cerca titolo sezione (anche se in colonna A c'è una 'x' di spunta)
    const titleCandidate = cells.find((c, idx) => c && !(idx === 0 && /^x$/i.test(c)))
    // accanto al titolo può esserci l'intestazione «CARICHI UTILIZZATI DAL CLIENTE» delle colonne dei pesi
    const nonMarker = cells.filter((c, idx) => c && !(idx === 0 && /^x$/i.test(c)) && !/^carichi\b/i.test(norm(c)))
    if (nonMarker.length === 1 && titleCandidate && GYM_SECTION.test(norm(titleCandidate))) {
      cur = { name: prettySection(titleCandidate), blocks: [] }
      sections.push(cur)
      cols = null
      continue
    }

    // in fondo al foglio le istruzioni del coach («COME UTILIZZARE IL MODELLO»): non sono esercizi
    if (nonMarker.length === 1 && titleCandidate && /^(come utilizzare|istruzioni|how to use)/i.test(norm(titleCandidate))) { cur = null; cols = null; continue }

    const exIdx = cells.findIndex((c) => /^esercizi|^exercise/i.test(norm(c)))
    if (exIdx >= 0) {
      const f = (re: RegExp) => {
        const i = cells.findIndex((c) => re.test(norm(c)))
        return i >= 0 ? i : undefined
      }
      cols = {
        ex: exIdx,
        sets: f(/^set|^serie/),
        reps: f(/^rep|^rip/),
        rest: f(/^recuper|^rest|^rec\b/),
        load: f(/^carico|^peso|^kg|^load/),
        ...weekCols(cells),
      }
      continue
    }

    if (!cur || !cols) continue
    const title = cells[cols.ex]
    if (!title) continue
    const b: WorkoutBlock = { id: `gym-${sections.length}-${cur.blocks.length + 1}`, phase: 'main', title }
    if (cols.sets !== undefined && cells[cols.sets]) b.sets = cells[cols.sets]
    if (cols.reps !== undefined && cells[cols.reps]) b.reps = repsText(rows[r]?.[cols.reps], cells[cols.reps])
    if (cols.rest !== undefined && cells[cols.rest]) b.rest = cells[cols.rest]
    if (cols.load !== undefined && cells[cols.load]) b.load = cells[cols.load]
    b.sheetRow = r + 1
    if (cols.week !== undefined && cols.weeks) {
      b.weekCol = cols.week
      b.weeks = cols.weeks
      b.loads = Array.from({ length: cols.weeks }, (_, i) => cells[cols!.week! + i] ?? '')
    }
    cur.blocks.push(b)
  }

  return sections
    .filter((s) => s.blocks.length > 0)
    .slice(0, 5)
    .map((s, idx) => {
      const slot = (idx + 1) as SheetSlot
      return {
        id: `sheet-${slot}`,
        slot,
        name: s.name,
        notes: '',
        blocks: s.blocks,
        updatedAt: now,
      }
    })
}

const fmtKm = (km: number): string => {
  const s = Number.isInteger(km) ? String(km) : km.toFixed(2).replace(/0+$/, '').replace(/\.$/, '').replace('.', ',')
  return `${s}km`
}

const fmtPacePrime = (raw: string): string => {
  const s = raw.replace(/\/km/gi, '').trim()
  const m = /^(\d{1,2})[:'’](\d{2})"?$/.exec(s)
  return m ? `${m[1]}'${m[2]}"` : s
}

const fmtSec = (sec: number): string => {
  const r = Math.round(sec)
  if (r < 60) return `${r}"`
  return `${Math.floor(r / 60)}'${p2(r % 60)}"`
}

const fmtSplitsList = (splits?: Split[]): string => {
  if (!splits?.length) return ''
  const items = splits.map((sp) => {
    const p = sp.pace ? fmtPacePrime(sp.pace) : ''
    if (sp.distanceM && sp.distanceM < 900 && sp.sec) {
      return p ? `${fmtSec(sp.sec)} (${p}/km)` : fmtSec(sp.sec)
    }
    return p || (sp.sec ? fmtSec(sp.sec) : '')
  }).filter(Boolean)
  return items.length ? `(${items.join(' - ')})` : ''
}

const runLabelOf = (title: string): string => {
  const cleaned = title
    .replace(/^\s*\d+(?:[.,]\d+)?\s*km\b\s*/i, '')
    .replace(/@.*$/, '')
    .trim()
  if (!cleaned) return 'Allenamento'
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
}

const formatPhaseLine = (label: string, km?: number, durMin?: number, pace?: string, splits?: Split[]): string => {
  const head = [km !== undefined ? fmtKm(km) : '', label].filter(Boolean).join(' ')
  const metrics: string[] = []
  if (pace?.trim()) metrics.push(`${fmtPacePrime(pace)} avg`)
  else if (durMin !== undefined) metrics.push(`${Math.round(durMin)}'`)
  const sp = fmtSplitsList(splits)
  const right = [metrics.join(' - '), sp].filter(Boolean).join(' ')
  return right ? `${head} > ${right}` : head
}

/** Formatta il feedback dell'atleta nelle 4 colonne C, D, E, F del foglio Programma. */
export function formatFeedbackRow(s: WorkoutSession, style: SheetStyle = 'classic'): [string, string, string, string] {
  const fb = s.feedback
  if (s.status === 'planned' && !fb) return ['', '', '', '']
  if (style === 'coach2027') return formatCoach2027Row(s)

  // C: Allenamento svolto (formato PROGRAMMA 2026)
  let colC = ''
  if (s.status === 'skipped') {
    colC = 'Saltato'
  } else if (fb?.phases && (fb.phases.warmup || fb.phases.main || fb.phases.cooldown)) {
    const lines: string[] = []
    if (fb.phases.warmup) {
      const w = fb.phases.warmup
      lines.push(formatPhaseLine('Fondo', w.distanceKm, w.durationMin, w.avgPace, w.splits))
    }
    if (fb.phases.main) {
      const m = fb.phases.main
      lines.push(formatPhaseLine('Main set', m.distanceKm, m.durationMin, m.avgPace, m.splits))
    }
    if (fb.phases.cooldown) {
      const c = fb.phases.cooldown
      lines.push(formatPhaseLine('Scarico', c.distanceKm, c.durationMin, c.avgPace, c.splits))
    }
    colC = lines.filter(Boolean).join('\n')
  } else if (fb?.distanceKm !== undefined || fb?.avgPace || fb?.durationMin !== undefined) {
    colC = formatPhaseLine(runLabelOf(s.title), fb?.distanceKm, fb?.durationMin, fb?.avgPace, fb?.splits)
  } else {
    colC = s.status === 'partial' ? 'Parziale' : 'Completato'
  }

  // D: Passi al km
  let colD = fb?.avgPace?.trim() ? fmtPacePrime(fb.avgPace) : ''
  if (!colD && fb?.phases) {
    const ph = [
      fb.phases.warmup?.avgPace ? `W ${fmtPacePrime(fb.phases.warmup.avgPace)}` : '',
      fb.phases.main?.avgPace ? `M ${fmtPacePrime(fb.phases.main.avgPace)}` : '',
      fb.phases.cooldown?.avgPace ? `C ${fmtPacePrime(fb.phases.cooldown.avgPace)}` : '',
    ].filter(Boolean)
    if (ph.length) colD = ph.join(' · ')
  }

  // E: Sensazioni generali
  const feelLabel = fb?.feel ? FEELS.find((f) => f.id === fb.feel)?.label ?? '' : ''
  const rpeLabel = fb?.rpe ? `RPE ${fb.rpe}/10` : ''
  const colE = [feelLabel, rpeLabel].filter(Boolean).join(' · ')

  // F: Note per il coach
  const colF = fb?.comment?.trim() ?? ''

  return [colC, colD, colE, colF]
}

/**
 * Foglio 2027, come chiede il coach: C = esito (Svolto / Altro se la seduta è cambiata / Non svolto), D = passi al km,
 * E = una voce del menu a tendina (altrimenti Google rifiuta la scrittura), F = note per il coach (con l'RPE davanti).
 */
function formatCoach2027Row(s: WorkoutSession): [string, string, string, string] {
  const fb = s.feedback
  const colC = s.status === 'skipped' ? 'Non svolto' : s.status === 'partial' ? 'Altro' : 'Svolto'
  let colD = fb?.avgPace?.trim() ? fmtPacePrime(fb.avgPace) : ''
  if (!colD && fb?.phases) {
    colD = [
      fb.phases.warmup?.avgPace ? `W ${fmtPacePrime(fb.phases.warmup.avgPace)}` : '',
      fb.phases.main?.avgPace ? `M ${fmtPacePrime(fb.phases.main.avgPace)}` : '',
      fb.phases.cooldown?.avgPace ? `C ${fmtPacePrime(fb.phases.cooldown.avgPace)}` : '',
    ].filter(Boolean).join(' · ')
  }
  const colE = fb?.feel ? COACH_FEELS[fb.feel] : ''
  const colF = [fb?.rpe ? `RPE ${fb.rpe}/10` : '', fb?.comment?.trim() ?? ''].filter(Boolean).join(' · ')
  return [colC, colD, colE, colF]
}

/**
 * Colore del testo di «Allenamento svolto» (regola di Emilio): verde se svolto come da programma, arancione se svolto in parte,
 * nessun colore (quello del foglio) negli altri casi.
 */
export type DoneColor = 'green' | 'orange' | null
export const doneColorOf = (s: Pick<WorkoutSession, 'status'>): DoneColor => (s.status === 'done' ? 'green' : s.status === 'partial' ? 'orange' : null)

/**
 * Unisce le sedute lette dal foglio con quelle sul dispositivo.
 * - Il foglio comanda, tranne per le righe con feedback ancora da inviare (`dirtyRows`).
 * - Una seduta del foglio (id `sheet-…` o con `sheetRow`) non resta mai come copia locale: niente doppioni.
 * - `rescueRows`: righe vuote nel foglio con un feedback dato sul dispositivo a una copia senza riga (che quindi non è mai partito):
 *   si tiene e si scrive nel foglio.
 */
export function mergeSheetSessions(local: WorkoutSession[], fromSheet: WorkoutSession[], dirtyRows: ReadonlySet<number>): { sessions: WorkoutSession[]; rescueRows: number[] } {
  const fromSheetCopy = (x: WorkoutSession) => !!x.sheetRow || x.id.startsWith('sheet-')
  const byRow = new Map<number, WorkoutSession>()
  const byId = new Map<string, WorkoutSession[]>()
  for (const ls of local) {
    if (ls.sheetRow) byRow.set(ls.sheetRow, ls)
    byId.set(ls.id, [...(byId.get(ls.id) ?? []), ls])
  }
  const logged = (x?: WorkoutSession) => !!x && x.status !== 'planned'
  const rescueRows: number[] = []
  const sessions = fromSheet.map((rs) => {
    const sameId = byId.get(rs.id) ?? []
    // tra le copie, quella con il feedback (la più recente)
    const cands = [rs.sheetRow ? byRow.get(rs.sheetRow) : undefined, ...sameId].filter((x): x is WorkoutSession => !!x)
    const prev = cands.filter(logged).sort((a, b) => (b.logUpdatedAt || '').localeCompare(a.logUpdatedAt || ''))[0] ?? cands[0]
    if (!prev) return rs
    // solo una copia senza riga (non poteva essere inviata): se la riga del foglio è vuota perché qualcuno l'ha svuotata, vince il foglio
    const rescue = !!rs.sheetRow && !dirtyRows.has(rs.sheetRow) && !rs.feedback && rs.status === 'planned' && logged(prev) && !prev.sheetRow
    if (rescue) rescueRows.push(rs.sheetRow!)
    const keepLocalLog = rescue || !!(rs.sheetRow && dirtyRows.has(rs.sheetRow))
    const fb = keepLocalLog
      ? prev.feedback
      : rs.feedback
        ? { ...rs.feedback, splits: prev.feedback?.splits ?? rs.feedback.splits, phases: prev.feedback?.phases ?? rs.feedback.phases, strava: prev.feedback?.strava ?? rs.feedback.strava, ...(prev.feedback?.sheetSlots ? { sheetSlots: prev.feedback.sheetSlots } : {}) }
        : prev.feedback
    // le schede (impostate con «Modifica» o scelte dall'atleta) non stanno nel foglio: restano quelle del dispositivo
    return { ...rs, status: keepLocalLog ? prev.status : rs.status, feedback: fb, logUpdatedAt: keepLocalLog ? prev.logUpdatedAt : (rs.logUpdatedAt || prev.logUpdatedAt), ...(prev.chosenSlots?.length ? { chosenSlots: prev.chosenSlots } : {}), ...(prev.sheetSlots?.length ? { sheetSlots: prev.sheetSlots } : {}) }
  })
  const extraLocal = local.filter((ls) => !fromSheetCopy(ls))
  return { sessions: [...sessions, ...extraLocal], rescueRows }
}

