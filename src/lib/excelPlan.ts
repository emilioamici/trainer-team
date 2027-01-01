/**
 * Lettura LOCALE (senza AI) degli Excel con la struttura più comune dei coach:
 *  - un foglio «programma» con una riga per giorno: mese (GEN, FEB…) o data, giorno del mese, allenamento, risultato, sensazioni;
 *  - un foglio di schede di palestra divise in «GIORNO 1», «GIORNO 2»… (Modalità · Esercizio · Set · Reps…), con i superset;
 *  - altri fogli (per esempio appuntamenti / check) che qui non si leggono: vengono segnalati.
 * Il risultato è lo stesso JSON che produce l'AI (sessions + sheets), da controllare prima di importarlo.
 */
import type { Discipline } from '../types'
import type { Merge, SheetLike } from '../services/xlsx'

type Cell = SheetLike['data'][number][number]
const txt = (c: Cell): string => (c === null || c === undefined ? '' : c instanceof Date ? c.toISOString().slice(0, 10) : String(c)).trim()
const p2 = (n: number) => String(n).padStart(2, '0')
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim()

const MONTHS: Record<string, number> = {
  gen: 1, gennaio: 1, jan: 1, january: 1, feb: 2, febbraio: 2, february: 2, mar: 3, marzo: 3, march: 3, apr: 4, aprile: 4, april: 4,
  mag: 5, maggio: 5, may: 5, giu: 6, giugno: 6, jun: 6, june: 6, lug: 7, luglio: 7, jul: 7, july: 7, ago: 8, agosto: 8, aug: 8, august: 8,
  set: 9, settembre: 9, sep: 9, sept: 9, september: 9, ott: 10, ottobre: 10, oct: 10, october: 10, nov: 11, novembre: 11, november: 11,
  dic: 12, dicembre: 12, dec: 12, december: 12,
}
const monthOf = (c: Cell): number | undefined => MONTHS[norm(txt(c)).replace(/\.$/, '')]
const dayOf = (c: Cell): number | undefined => { const n = typeof c === 'number' ? c : /^\d{1,2}(\.0+)?$/.test(txt(c)) ? parseFloat(txt(c)) : NaN; return Number.isInteger(n) && n >= 1 && n <= 31 ? n : undefined }
const isoOf = (c: Cell): string | undefined => {
  if (c instanceof Date) return `${c.getFullYear()}-${p2(c.getMonth() + 1)}-${p2(c.getDate())}`
  const s = txt(c)
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); if (m) return `${m[1]}-${m[2]}-${m[3]}`
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s); if (m) return `${m[3]}-${p2(+m[2])}-${p2(+m[1])}`
  return undefined
}
const validDate = (y: number, m: number, d: number) => { const x = new Date(Date.UTC(y, m - 1, d)); return x.getUTCMonth() === m - 1 && x.getUTCDate() === d }

// ---------- allenamento: disciplina, obiettivo, blocchi ----------
const REST = /^(riposo|rest|off|recupero|-+)$/i
/** Disciplina dal testo dell'allenamento (euristica: in caso di dubbio potenziamento, modificabile dopo). */
/** Gara (obiettivo): nomi di gare tipici («Trail …», «… Night Run», «Hyrox Torino», «Capanne (5km)», «Gennaiola 10km», «Valencia 10k Iberçaja (10 km)»). */
const isRace = (text: string): boolean => {
  const t = text.trim()
  if (/\d+\s*x\s*\(?\d|^palestra|^hyrox\s*\(/i.test(t)) return false // allenamenti che parlano di gara («ritmo gara», «strategia gara»)
  if (/\b(trail|night run|run by night|marcia|maratona|maratonina|half marathon|marathon|corsa campestre)\b/i.test(t)) return true
  if (/^hyrox\s+(?!\(|seduta|simulaz|solo|valutare|tecnica)[A-ZÀ-Ý]/i.test(t) && /^hyrox\s+[A-ZÀ-Ý]/.test(t.replace(/^HYROX/i, 'hyrox'))) return true
  return /^[A-ZÀ-Ý](?:[\p{L}' .]|\d+k(?!\p{L}))+\(\d+(?:[.,]\d+)?\s*km\)$/u.test(t) || /^[A-ZÀ-Ý][\p{L}']+\s+\d+(?:[.,]\d+)?\s*km$/u.test(t)
}

export const guessDiscipline = (text: string): Discipline => {
  if (isRace(text)) return 'gara'
  const s = norm(text)
  if (/\b(bike|bici|cyclette|spinning|nuoto|swim|row|vogatore|ski ?erg|crossfit|hyrox|palestra|gym|forza|core|mobilita)\b/.test(s) && !/\bfondo|scarico|corsa\b/.test(s)) return 'potenziamento'
  const run = /\d\s*km|\bkm\b|\bfondo|scarico|corsa|lungo|lento|ripetut|\d{2,4}\s*m\b|\bpasso|@/.test(s)
  if (!run) return 'potenziamento'
  if (/\d+\s*x\s*\(?\s*\d/.test(s) || s.split(/\s\+\s/).length > 1) return 'corsa_intervalli'
  if (/progressiv/.test(s)) return 'fondo_progressivo'
  if (/@|soglia|medio|ritmo gara/.test(s)) return 'fondo_veloce'
  return 'fondo_lento'
}
const distanceOf = (s: string) => { const m = /(\d+(?:[.,]\d+)?(?:\s*-\s*\d+(?:[.,]\d+)?)?)\s*km\b/i.exec(s); return m ? `${m[1].replace(/\s+/g, '')} km` : undefined }
/** Gara: la distanza più lunga citata (es. «4 km riscaldamento + Rieti Marathon 12km» → 12 km). */
const raceKm = (s: string) => { const all = [...s.matchAll(/(\d+(?:[.,]\d+)?)\s*km\b/gi)].map((m) => m[1]!); if (!all.length) return undefined; const best = all.reduce((a, b) => (parseFloat(b.replace(',', '.')) > parseFloat(a.replace(',', '.')) ? b : a)); return `${best} km` }
const metersOf = (s: string) => { const m = /\b(\d{2,4})\s*m\b/i.exec(s); return m ? `${m[1]} m` : undefined }
const paceOf = (s: string) => { const m = /@\s*([0-9]{1,2}['’:][0-9]{2}"?(?:\s*\/\s*[0-9]{1,2}"?)?)/.exec(s); return m ? m[1].trim() : undefined }

interface Block { phase: 'warmup' | 'main' | 'cooldown'; title: string; sets?: string; reps?: string; distance?: string; pace?: string; rest?: string; load?: string; notes?: string; supersetId?: string }

/** Divide l'allenamento sui «+» (e sugli a capo) che non stanno tra parentesi: «8 km fondo + 5x(100 forte + 100 lento)» → 2 parti. */
const splitParts = (text: string): string[] => {
  const out: string[] = []
  let depth = 0, cur = ''
  for (const ch of text) {
    if (ch === '(' || ch === '[') depth++
    else if ((ch === ')' || ch === ']') && depth > 0) depth--
    if ((ch === '+' || ch === '\n') && depth === 0) { out.push(cur); cur = ''; continue }
    cur += ch
  }
  out.push(cur)
  return out.map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean)
}
/** «6x500 …» senza unità: la ripetuta è in metri. */
const repMetersOf = (p: string) => { const m = /^\d+\s*x\s*(\d{2,4})\b(?![.,]\d|\s*(?:k|'|’|"))/i.exec(p); return m ? `${m[1]} m` : undefined }
/** Parte «facile» (riscaldamento / defaticamento): fondo, scarico (anche «scrico»), lento, riscaldamento, defaticamento, oppure solo una distanza («2 km»). */
const isEasyPart = (p: string): boolean => {
  const s = norm(p)
  if (/\d+\s*x|variat|progressiv|ripetut|soglia|medio|forte|ritmo|@/.test(s)) return false
  return /fondo|scari|scric|riscald|defat|lento|lenta|easy|warm|cool|jog|sciolt/.test(s) || /^\d+(?:[.,]\d+)?\s*(km|k|m)?$/.test(s)
}

/**
 * Ripetute: «3km fondo + 10x500 @3'30" con 1' rec + 2km fondo» → warm up · main set · cool down.
 * Anche più di 3 parti: la prima parte facile è il warm up, l'ultima il cool down, tutto quello che sta in mezzo è main set
 * («2 km fondo + 6x500 + 3 km medio + 2 km defaticamento» → warm up · 2 main set · cool down).
 */
export const intervalBlocks = (text: string): Block[] => {
  const parts = splitParts(text)
  const n = parts.length
  return parts.map((p, i): Block => {
    const easy = n > 1 && isEasyPart(p)
    const phase = easy && i === 0 ? 'warmup' : easy && i === n - 1 ? 'cooldown' : 'main'
    const sets = /^(\d+)\s*x/i.exec(p)?.[1]
    const rest = (/(\d+(?:['’]|''|")\d*\s*(?:"|'')?)\s*rec/i.exec(p) ?? /\b(?:rec(?:upero)?|re)\.?\s*(\d+(?:['’]|''|")\d*\s*(?:"|'')?)/i.exec(p))?.[1]
    const b: Block = { phase, title: p }
    const dist = distanceOf(p) ?? metersOf(p) ?? repMetersOf(p); const pace = paceOf(p)
    if (sets) b.sets = sets
    if (dist) b.distance = dist
    if (pace) b.pace = pace
    if (rest) b.rest = rest.trim()
    return b
  })
}

// ---------- foglio programma ----------
interface Cols { header: number; workout: number; result?: number; feel?: number; month?: number; day?: number; date?: number }
const findProgramCols = (s: SheetLike): Cols | null => {
  for (let r = 0; r < Math.min(12, s.data.length); r++) {
    const row = s.data[r] ?? []
    const workout = row.findIndex((c) => /^(allenament|workout|seduta|programma|training)/i.test(norm(txt(c))))
    if (workout < 0) continue
    const col = (re: RegExp) => { const i = row.findIndex((c) => re.test(norm(txt(c)))); return i >= 0 ? i : undefined }
    const cols: Cols = { header: r, workout, result: col(/^risultat|^result|^svolto|^fatto/), feel: col(/^sensazion|^feedback|^commento|^feeling/), date: col(/^data$|^date$/) }
    // mese e giorno: le colonne a sinistra dell'allenamento con più mesi / numeri 1-31 nelle righe sotto
    const score = (fn: (c: Cell) => unknown, min = 2) => {
      let best: number | undefined, n = 0
      for (let c = 0; c < workout; c++) {
        let k = 0
        for (let i = r + 1; i < Math.min(s.data.length, r + 120); i++) if (fn(s.data[i]?.[c] ?? null) !== undefined) k++
        if (k > n) { n = k; best = c }
      }
      return n >= min ? best : undefined
    }
    if (cols.date === undefined) cols.date = score(isoOf)
    if (cols.date === undefined) { cols.month = score(monthOf, 1); cols.day = score(dayOf); if (cols.month === undefined || cols.day === undefined) continue }
    return cols
  }
  return null
}

export interface ExcelSession {
  date: string; title: string; discipline: Discipline; coachNotes: string; blocks: Block[]
  target?: { distance?: string; pace?: string }; status?: 'done' | 'skipped'; feedback?: { comment: string }
}
const sessionOf = (date: string, workout: string, result: string, feel: string): ExcelSession => {
  const title = workout.replace(/\s+/g, ' ').trim()
  const discipline = guessDiscipline(workout)
  const s: ExcelSession = { date, title: title.length > 80 ? title.slice(0, 77) + '…' : title, discipline, coachNotes: title.length > 80 ? workout.trim() : '', blocks: [] }
  if (discipline === 'corsa_intervalli') s.blocks = intervalBlocks(workout)
  else if (discipline !== 'potenziamento') { const d = discipline === 'gara' ? raceKm(workout) : distanceOf(workout), pace = paceOf(workout); if (d || pace) s.target = { ...(d ? { distance: d } : {}), ...(pace ? { pace } : {}) } }
  if (result || feel) {
    s.status = /^(saltat|non fatto|skip|rest\b|riposo)/i.test(result) ? 'skipped' : 'done'
    s.feedback = { comment: [result && `Risultato: ${result}`, feel && `Sensazioni: ${feel}`].filter(Boolean).join('\n') }
  }
  return s
}

const readProgram = (s: SheetLike, cols: Cols, year0: number): ExcelSession[] => {
  const out: ExcelSession[] = []
  let year = year0, month: number | undefined, last = 0
  for (let r = cols.header + 1; r < s.data.length; r++) {
    const row = s.data[r] ?? []
    let date: string | undefined
    if (cols.date !== undefined) date = isoOf(row[cols.date] ?? null)
    else {
      const m = monthOf(row[cols.month!] ?? null)
      if (m !== undefined) { if (m < last) year++; month = m; last = m }
      const d = dayOf(row[cols.day!] ?? null)
      if (month && d && validDate(year, month, d)) date = `${year}-${p2(month)}-${p2(d)}`
    }
    const workout = txt(row[cols.workout] ?? null)
    if (!date || !workout || REST.test(workout)) continue
    out.push(sessionOf(date, workout, cols.result !== undefined ? txt(row[cols.result] ?? null) : '', cols.feel !== undefined ? txt(row[cols.feel] ?? null) : ''))
  }
  return out
}

// ---------- foglio schede (GIORNO 1, GIORNO 2…) ----------
export interface ExcelSheet { name: string; notes: string; blocks: Block[] }
const SHEET_TITLE = /^(giorno|scheda|day|workout|allenamento|seduta|sheet)\s*[\w]+$/i
const mergedRows = (merges: Merge[] | undefined, r: number, c: number) => merges?.find((m) => m.r0 === r && m.c0 <= c && c <= m.c1 && m.r1 > m.r0)

const readSheets = (s: SheetLike): ExcelSheet[] => {
  const out: ExcelSheet[] = []
  let cur: ExcelSheet | null = null
  let cols: { ex: number; sets?: number; reps?: number; load?: number; rest?: number; mode?: number; notes?: number } | null = null
  let ssLeft = 0, ssId = '', ssN = 0
  for (let r = 0; r < s.data.length; r++) {
    const row = s.data[r] ?? []
    const cells = row.map(txt)
    const filled = cells.filter(Boolean)
    if (filled.length === 1 && SHEET_TITLE.test(filled[0]!)) { cur = { name: filled[0]!, notes: '', blocks: [] }; out.push(cur); cols = null; ssLeft = 0; continue }
    const ex = cells.findIndex((c) => /^esercizi|^exercise/i.test(norm(c)))
    if (ex >= 0) {
      const f = (re: RegExp) => { const i = cells.findIndex((c) => re.test(norm(c))); return i >= 0 ? i : undefined }
      cols = { ex, sets: f(/^set|^serie/), reps: f(/^rep|^rip/), load: f(/^carico|^peso|^kg|^load/), rest: f(/^recuper|^rest|^rec\b/), mode: f(/^modalit|^tipo|^mode/), notes: f(/^note|^notes/) }
      continue
    }
    if (!cur || !cols) continue
    const title = cells[cols.ex]
    const mode = cols.mode !== undefined ? cells[cols.mode] : ''
    if (mode && /superset|triset|tri-set|giant|circuit/i.test(mode)) {
      const merge = mergedRows(s.merges, r, cols.mode!)
      ssLeft = merge ? merge.r1 - merge.r0 + 1 : /tri/i.test(mode) ? 3 : 2
      ssId = String.fromCharCode(65 + (ssN++ % 26))
    }
    if (!title) { if (!mode) ssLeft = 0; continue }
    const b: Block = { phase: 'main', title }
    const put = (k: 'sets' | 'reps' | 'load' | 'rest' | 'notes', i?: number) => { const v = i !== undefined ? cells[i] : ''; if (v) b[k] = v }
    put('sets', cols.sets); put('reps', cols.reps); put('load', cols.load); put('rest', cols.rest); put('notes', cols.notes)
    if (ssLeft > 0) { b.supersetId = ssId; ssLeft-- }
    cur.blocks.push(b)
  }
  return out.filter((x) => x.blocks.length > 0)
}

export interface ExcelRead {
  plan: { format: 'trainer-team-plan'; version: 1; sessions: ExcelSession[]; sheets: ExcelSheet[] }
  /** fogli letti come programma / come schede, e fogli non riconosciuti */
  program: string[]; gym: string[]; skipped: string[]
}
const hasData = (s: SheetLike) => s.data.some((r) => r?.some((c) => txt(c) !== ''))

/** null se nel file non c'è un foglio con la struttura attesa (allora resta l'AI). `fallbackYear`: anno se non è nel nome del foglio/file. */
export const readExcelPlan = (sheets: SheetLike[], fallbackYear: number, fileName = ''): ExcelRead | null => {
  const res: ExcelRead = { plan: { format: 'trainer-team-plan', version: 1, sessions: [], sheets: [] }, program: [], gym: [], skipped: [] }
  for (const s of sheets.filter(hasData)) {
    const cols = findProgramCols(s)
    if (cols) {
      const year = +(/\b(20\d{2})\b/.exec(s.sheet)?.[1] ?? /\b(20\d{2})\b/.exec(fileName)?.[1] ?? fallbackYear)
      const sess = readProgram(s, cols, year)
      if (sess.length) { res.plan.sessions.push(...sess); res.program.push(s.sheet); continue }
    }
    const gym = readSheets(s)
    if (gym.length) { res.plan.sheets.push(...gym.map((g) => ({ ...g, name: g.name.replace(/\b\w/g, (x) => x.toUpperCase()).replace(/\B\w+/g, (x) => x.toLowerCase()) }))); res.gym.push(s.sheet); continue }
    res.skipped.push(s.sheet)
  }
  return res.program.length ? res : null
}
