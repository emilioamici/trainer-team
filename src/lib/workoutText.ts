import type { Discipline, WorkoutBlock } from '../types'

/**
 * Legge gli allenamenti scritti come nel foglio Excel del coach:
 *   «4 km fondo + 6x1000 @3'45'' rec 2' + 2 km scarico»,  «3km fondo + 8x(300 @3'55'' + 200 @5'15'') + 2km fondo»,
 *   «10 km fondo @4'30''/40''», «60' bike 75-85 rpm», «Hyrox», «Riposo»
 * e li trasforma in blocchi (riscaldamento / centrale / defaticamento).
 */
export type ParsedBlock = Omit<WorkoutBlock, 'id'>
export interface ParsedWorkout {
  title: string
  discipline: Discipline
  blocks: ParsedBlock[]
  /** «Riposo»: non va creata nessuna seduta */
  rest: boolean
  /** «Strafoligno (10km)»: è una gara */
  race?: { distanceKm: number }
}

const norm = (s: string) =>
  s.replace(/[’‘´`′]/g, "'").replace(/[“”″]/g, '"').replace(/×/g, 'x').replace(/\s+/g, ' ').trim()

/** Divide sui «+» che non stanno dentro parentesi. */
const splitPlus = (s: string): string[] => {
  const out: string[] = []
  let depth = 0
  let cur = ''
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (c === '(') depth++
    if (c === ')') depth = Math.max(0, depth - 1)
    if (c === '+' && depth === 0 && s[i - 1] === ' ' && s[i + 1] === ' ') { out.push(cur.trim()); cur = ''; continue }
    cur += c
  }
  if (cur.trim()) out.push(cur.trim())
  return out
}

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)
const num = (s: string) => parseFloat(s.replace(',', '.'))
const distText = (n: number, unit: string) => `${Number.isInteger(n) ? n : n.toString().replace('.', ',')} ${unit}`

/** «@3'45''/50''» → «3'45''/50''» */
const paceOf = (s: string): string | undefined => /@\s*([\d][\d'"]*(?:\s*[/-]\s*[\d][\d'"]*)?)/.exec(s)?.[1]?.replace(/\s+/g, '')
/** «rec 2'», «con 1' rec», «/ 1'30''», «rec 90''» → «2'» */
const restOf = (s: string): string | undefined => {
  const a = /(?:^|\s)rec(?:upero)?\.?\s*(\d[\d'"]*)/i.exec(s)?.[1]
  const b = /con\s+(\d[\d'"]*)\s*(?:di\s+)?rec/i.exec(s)?.[1]
  const c = /\/\s*(\d+['"][\d'"]*)/.exec(s)?.[1]
  return a ?? b ?? c
}

const LABELS: [RegExp, string][] = [
  [/scarico/i, 'Scarico'], [/progressiv/i, 'Progressivo'], [/soglia/i, 'Soglia'], [/medio/i, 'Medio'], [/lento/i, 'Fondo lento'],
  [/fondo/i, 'Fondo'], [/lungo/i, 'Lungo'], [/riscaldamento/i, 'Riscaldamento'], [/defaticamento/i, 'Defaticamento'],
]
const labelOf = (s: string) => LABELS.find(([r]) => r.test(s))?.[1]

const parseSegment = (raw: string): ParsedBlock => {
  const seg = norm(raw)
  const note = /\(([^()]*)\)\s*$/.exec(seg)
  const body = note ? seg.slice(0, note.index).trim() : seg

  // N x (A ... + B ...)   oppure   N x (100 forte 100 piano)
  const comp = /^(\d+)\s*x\s*\((.+)\)\s*(.*)$/i.exec(seg)
  if (comp) {
    const inner = comp[2]
    const strides = /forte|piano/i.test(inner) && !/@/.test(inner)
    return {
      phase: 'main',
      title: strides ? 'Allunghi' : 'Ripetute',
      sets: comp[1],
      notes: inner.replace(/\s*\+\s*/g, ' + '),
      pace: paceOf(inner),
      rest: restOf(comp[3]) ?? restOf(inner),
    }
  }
  // N x D [@ritmo] [rec]
  const rep = /^(\d+)\s*x\s*(\d+(?:[.,]\d+)?)\s*(km|m)?\b(.*)$/i.exec(body)
  if (rep) {
    const d = num(rep[2])
    const unit = (rep[3] ?? (d >= 50 ? 'm' : 'km')).toLowerCase()
    return {
      phase: 'main',
      title: 'Ripetute',
      sets: rep[1],
      distance: distText(d, unit),
      pace: paceOf(rep[4]),
      rest: restOf(rep[4]),
      ...(note ? { notes: note[1] } : {}),
    }
  }
  // 10 km fondo @4'30''
  const km = /^(\d+(?:[.,]\d+)?)\s*km\b\s*(.*)$/i.exec(body)
  if (km) {
    const rest = km[2]
    const label = labelOf(rest) ?? (paceOf(rest) ? 'Corsa' : 'Corsa')
    return {
      phase: 'main',
      title: label,
      distance: distText(num(km[1]), 'km'),
      pace: paceOf(rest),
      ...(note ? { notes: note[1] } : /\b(ultimi|poi|prog|finale)/i.test(rest) ? { notes: rest.replace(/@\S+/g, '').trim() } : {}),
    }
  }
  // 60' bike 75-85 rpm  /  45 min bike
  const dur = /^(\d+)\s*(?:'|min)\s*(.*)$/i.exec(body)
  if (dur) {
    const what = dur[2].replace(/\d+\s*-\s*\d+\s*rpm.*$/i, '').trim()
    const rpm = /(\d+\s*-\s*\d+\s*rpm)/i.exec(dur[2])?.[1]
    return { phase: 'main', title: cap(what) || 'Allenamento', duration: `${dur[1]}'`, ...(rpm ? { notes: rpm } : {}), ...(note ? { notes: note[1] } : {}) }
  }
  return { phase: 'main', title: cap(body) || cap(seg), ...(note ? { notes: note[1] } : {}) }
}

const isPlain = (b: ParsedBlock) => !b.sets && !!b.distance && /^(Fondo|Scarico|Corsa|Fondo lento|Riscaldamento|Defaticamento)$/.test(b.title)
const kmOf = (b: ParsedBlock) => {
  const m = /^([\d.,]+)\s*(km|m)$/.exec(b.distance ?? '')
  if (!m) return 0
  const n = num(m[1])
  return (m[2] === 'm' ? n / 1000 : n) * Math.max(1, parseInt(b.sets ?? '1', 10) || 1)
}

export const parseWorkoutText = (input: string): ParsedWorkout => {
  const text = norm(input)
  if (!text) return { title: '', discipline: 'strength', blocks: [], rest: false }
  const low = text.toLowerCase()
  if (/^(riposo|rest)\b/.test(low) && !/\+/.test(text)) return { title: 'Riposo', discipline: 'recovery', blocks: [], rest: true }

  // «Nome gara (10km)»: una gara
  const race = /^([^+@\d(][^+@(]*?)\s*\((\d+(?:[.,]\d+)?)\s*km\)\s*$/i.exec(text)
  if (race) return { title: race[1].trim().slice(0, 64), discipline: 'other', blocks: [], rest: false, race: { distanceKm: num(race[2]) } }

  const blocks = splitPlus(text).map(parseSegment)
  // fasi: il fondo iniziale è riscaldamento, quello finale defaticamento
  const hasKey = blocks.some((b) => !!b.sets || (!!b.pace && !isPlain(b)) || !isPlain(b))
  if (blocks.length >= 2 && blocks.some((b) => b.sets)) {
    if (isPlain(blocks[0])) blocks[0].phase = 'warmup'
    const last = blocks[blocks.length - 1]
    if (blocks.length >= 2 && isPlain(last) && last !== blocks[0]) last.phase = 'cooldown'
  } else if (blocks.length >= 3 && hasKey) {
    if (isPlain(blocks[0])) blocks[0].phase = 'warmup'
    if (isPlain(blocks[blocks.length - 1])) blocks[blocks.length - 1].phase = 'cooldown'
  }

  const distanceBlocks = blocks.filter((b) => b.distance || b.sets)
  let discipline: Discipline
  if (/hyrox/.test(low)) discipline = 'hyrox'
  else if (distanceBlocks.length && /\bkm\b|\bx\s*\d/.test(low) && !/bike|row|ski|crossfit|palestra/.test(low)) {
    const quality = blocks.some((b) => !!b.sets || /soglia|medio|progressiv|ripet|forte|gara/i.test(`${b.title} ${b.notes ?? ''}`))
    discipline = quality ? 'run_quality' : 'run_long'
  } else if (/bike|row|ski|ergo|vogatore/.test(low)) discipline = 'ergo'
  else if (/crossfit|palestra|potenziamento|forza|pesi/.test(low)) discipline = 'strength'
  else if (/mobilit|stretching/.test(low)) discipline = 'mobility_prehab'
  else if (/tennis|padel|partita|gara|trail|run by|marathon|maratona/.test(low)) discipline = 'other'
  else discipline = 'strength'

  const reps = blocks.find((b) => b.sets && b.distance)
  const totalKm = Math.round(blocks.reduce((a, b) => a + kmOf(b), 0) * 10) / 10
  let title: string
  if (reps) title = `Ripetute ${reps.sets}×${reps.distance}`
  else if (blocks.length === 1 && blocks[0].distance && discipline.startsWith('run_')) title = `${blocks[0].title} ${blocks[0].distance}`
  else if (discipline.startsWith('run_') && totalKm) title = `Corsa ${distText(totalKm, 'km')}`
  else title = blocks[0]?.title ? cap(blocks[0].title) : cap(text)
  return { title: title.slice(0, 64), discipline, blocks, rest: false }
}

// ---------- righe incollate da Excel ----------
const MONTHS: Record<string, number> = { gen: 1, feb: 2, mar: 3, apr: 4, mag: 5, giu: 6, lug: 7, ago: 8, set: 9, ott: 10, nov: 11, dic: 12 }
const pad = (n: number) => String(n).padStart(2, '0')

export interface PastedRow { date: string; text: string }
/** «19/01<TAB>…», «19/01/2026; …», «2026-01-19 …», «19 gen …». `year` = anno da usare quando manca. */
export const parseRows = (raw: string, year: number): PastedRow[] => {
  const rows: PastedRow[] = []
  for (const line of raw.split(/\r?\n/)) {
    const l = line.trim()
    if (!l) continue
    let m = /^(\d{4})-(\d{2})-(\d{2})\s*[\t;,]?\s*(.*)$/.exec(l)
    if (m) { rows.push({ date: `${m[1]}-${m[2]}-${m[3]}`, text: m[4].trim() }); continue }
    m = /^(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4}))?\s*[\t;]?\s*(.*)$/.exec(l)
    if (m) {
      const y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : year
      rows.push({ date: `${y}-${pad(+m[2])}-${pad(+m[1])}`, text: m[4].trim() }); continue
    }
    m = /^(\d{1,2})\s+([a-zà-ù]{3})[a-zà-ù]*\.?\s*[\t;]?\s*(.*)$/i.exec(l)
    if (m && MONTHS[m[2].toLowerCase()]) rows.push({ date: `${year}-${pad(MONTHS[m[2].toLowerCase()])}-${pad(+m[1])}`, text: m[3].trim() })
  }
  return rows.filter((r) => r.text)
}
