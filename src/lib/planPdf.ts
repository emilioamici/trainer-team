import type { jsPDF } from 'jspdf'
import { locale, T, t } from '../i18n'
import type { Discipline, TrainingPlanDatabase, WorkoutBlock, WorkoutSession } from '../types'
import { addDays, fmtDay, weekStart } from './dates'
import { focusText } from './labels'
import { DISCIPLINES, FEELS, PHASE_ORDER, STATUS_LABEL, printBlocks, phaseNames, sheetsOf } from './disciplines'
import { plannedKm } from './stravaMap'
import { groupBlocks } from './timer'

/**
 * PDF del piano, pensato per la stampa: A4 verticale, una settimana per pagina in una tabella; i colori delle discipline hanno
 * sempre anche l'etichetta scritta, quindi si legge anche in bianco e nero. Piè di pagina su ogni pagina.
 * La libreria (jsPDF) si carica solo quando serve.
 */

// ---------- testo: solo caratteri che i font standard del PDF sanno disegnare ----------
const WIN_EXTRA = new Set([...'€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ'])
const REPLACE: Record<string, string> = {
  '→': '->', '←': '<-', '⇒': '=>', '✓': 'v', '✔': 'v', '✗': 'x', '✘': 'x', '⋮': ':', '★': '*', '☆': '*', '−': '-', '⁄': '/',
  ' ': ' ', ' ': ' ', ' ': ' ', ' ': ' ', '\t': ' ', '\r': '', '​': '', '‍': '', '️': '', ' ': '\n',
}
/** Toglie/sostituisce ciò che non si può codificare (emoji, frecce, simboli): meglio un carattere in meno che uno sbagliato. */
export const sanitizePdfText = (s: string): string => {
  let out = ''
  for (const ch of s.normalize('NFC')) {
    const r = REPLACE[ch]
    if (r !== undefined) { out += r; continue }
    const c = ch.codePointAt(0) ?? 0
    if (ch === '\n' || (c >= 0x20 && c <= 0x7e) || (c >= 0xa1 && c <= 0xff) || WIN_EXTRA.has(ch)) out += ch
  }
  return out
}

// ---------- dati ----------
/** I parametri di un blocco su una riga: «4 × 8 · 12 kg · Rec 90'' · 400 m · 4:50 /km · Z2». */
export const blockLine = (b: WorkoutBlock): string => {
  const out: string[] = []
  if (b.sets && b.reps) out.push(`${b.sets} × ${b.reps}`)
  else if (b.sets) out.push(t('{n} serie', { n: b.sets }))
  else if (b.reps) out.push(t('{n} rip.', { n: b.reps }))
  if (b.load) out.push(b.load)
  if (b.distance) out.push(b.distance)
  if (b.duration) out.push(b.duration)
  if (b.pace) out.push(b.pace)
  if (b.zone) out.push(b.zone)
  if (b.rest) out.push(t('Rec {v}', { v: b.rest }))
  if (b.equipment && !(b.load ?? '').toLowerCase().includes(b.equipment.toLowerCase())) out.push(b.equipment) // l'attrezzo non si ripete se è già scritto nel carico
  return out.join(' · ')
}

export interface WeekGroup { start: string; sessions: WorkoutSession[] }
/** Allenamenti ordinati per data e raggruppati per settimana (lunedì). */
export const groupByWeek = (sessions: WorkoutSession[]): WeekGroup[] => {
  const sorted = [...sessions].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
  const out: WeekGroup[] = []
  for (const s of sorted) {
    const start = weekStart(s.date)
    const last = out[out.length - 1]
    if (last && last.start === start) last.sessions.push(s)
    else out.push({ start, sessions: [s] })
  }
  return out
}

export const planPdfFileName = (db: TrainingPlanDatabase, suffix = 'piano'): string => {
  const base = db.athlete.name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'piano'
  return `${base}-${suffix}.pdf`
}

// ---------- aspetto ----------
const DISCIPLINE_HEX: Record<Discipline, string> = {
  fondo_lento: '#16a34a', fondo_veloce: '#ea580c', fondo_progressivo: '#0d9488', corsa_intervalli: '#2563eb', potenziamento: '#d97706', gara: '#7c3aed',
}
export const INK: RGB = [31, 34, 38]
export const MUTED: RGB = [105, 112, 122]
export const LINE: RGB = [214, 218, 224]
export const SOFT: RGB = [243, 244, 246]
export type RGB = [number, number, number]
export const hexRgb = (hex: string): RGB => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]

export const W = 210, H = 297, M = 14, CW = W - M * 2
export const PT = 0.3528 // mm per punto tipografico
export const LH = 1.28
export const lineH = (fs: number) => fs * PT * LH

export interface PlanPdfOptions {
  /** logo (data URL PNG) da mettere in testa: facoltativo, senza il PDF si crea lo stesso */
  logoDataUrl?: string
  now?: Date
  /** solo gli allenamenti da questa data a quest'altra (estremi inclusi, AAAA-MM-GG): per esempio una settimana */
  from?: string
  to?: string
  /** solo questi allenamenti (per esempio uno solo, da appendere in palestra) */
  sessionIds?: string[]
  /** aggiunge a ogni allenamento già svolto stato, durata, distanza, RPE, sensazione e commento dell'atleta */
  withFeedback?: boolean
  /** mascotte del coach (data URL PNG) in alto a destra: facoltativa */
  mascotDataUrl?: string
  /** nome del coach («Coach: …»); senza, quello salvato nel piano */
  coachName?: string
}

/** Gli allenamenti da stampare, in ordine di data, secondo le opzioni. */
export const sessionsForPdf = (db: TrainingPlanDatabase, o: Pick<PlanPdfOptions, 'from' | 'to' | 'sessionIds'> = {}): WorkoutSession[] =>
  db.sessions
    .filter((s) => (o.sessionIds ? o.sessionIds.includes(s.id) : (!o.from || s.date >= o.from) && (!o.to || s.date <= o.to)))
    .sort((p, q) => p.date.localeCompare(q.date) || p.id.localeCompare(q.id))

/** Riga di feedback di un allenamento svolto («Completato · 52' · 8,2 km · RPE 7/10 · Bene») e commento; null se da fare. */
export const feedbackSummary = (s: WorkoutSession): { head: string; comment: string } | null => {
  if (s.status === 'planned') return null
  const fb = s.feedback
  const feel = FEELS.find((f) => f.id === fb?.feel)
  const head = [
    t(STATUS_LABEL[s.status]),
    fb?.durationMin ? `${fb.durationMin}'` : '',
    fb?.distanceKm ? `${String(fb.distanceKm).replace('.', ',')} km` : '',
    fb?.avgPace ?? '',
    fb?.rpe ? `RPE ${fb.rpe}/10` : '',
    feel ? t(feel.label) : '',
  ].filter(Boolean).join(' · ')
  return { head, comment: fb?.comment?.trim() ?? '' }
}

// ---------- tabella settimanale ----------
/** Colonne della tabella: larghezze in mm (totale = CW). */
const COLS = [
  { key: 'day', label: T('Giorno'), w: 22 },
  { key: 'focus', label: T('Focus'), w: 26 },
  { key: 'ex', label: T('Esercizi / Sessione'), w: 62 },
  { key: 'sets', label: T('Serie × Rip'), w: 20 },
  { key: 'target', label: T('Target / Carico'), w: 30 },
  { key: 'dur', label: T('Durata / Rec'), w: 22 },
] as const
type ColKey = (typeof COLS)[number]['key']
const COL_X = COLS.reduce<Record<ColKey, number>>((acc, c, i) => ({ ...acc, [c.key]: i ? acc[COLS[i - 1]!.key] + COLS[i - 1]!.w : M }), {} as Record<ColKey, number>)
const COL_W = Object.fromEntries(COLS.map((c) => [c.key, c.w])) as Record<ColKey, number>

/** Le tre colonne dei parametri di un esercizio: serie × ripetizioni, target/carico, durata/recupero. */
export const blockCells = (b: WorkoutBlock): { sets: string; target: string; dur: string } => ({
  sets: b.sets && b.reps ? `${b.sets} × ${b.reps}` : b.sets ? t('{n} serie', { n: b.sets }) : b.reps ? t('{n} rip.', { n: b.reps }) : '',
  target: [b.distance, b.pace, b.zone, b.load, b.equipment && !(b.load ?? '').toLowerCase().includes(b.equipment.toLowerCase()) ? b.equipment : ''].filter(Boolean).join('\n'),
  dur: [b.duration, b.rest ? t('Rec {v}', { v: b.rest }) : ''].filter(Boolean).join('\n'),
})

const plural = (n: number, one: string, many: string) => (n === 1 ? t(one) : t(many, { n }))
const mix = (c: RGB, k: number): RGB => [Math.round(255 - (255 - c[0]) * k), Math.round(255 - (255 - c[1]) * k), Math.round(255 - (255 - c[2]) * k)]
const ZEBRA: RGB = [247, 249, 252]
const HEAD: RGB = [36, 48, 66]

/**
 * Crea il PDF del piano: una settimana per pagina, in una tabella (giorno · focus · esercizi · serie × rip · target/carico · durata/rec),
 * con i colori delle discipline e in testa la mascotte e il nome del coach.
 */
export async function buildPlanPdf(db: TrainingPlanDatabase, opts: PlanPdfOptions = {}): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const doc: jsPDF = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  doc.setLineHeightFactor(LH)

  const a = db.athlete
  const sessions = sessionsForPdf(db, opts)
  const weeks = groupByWeek(sessions)
  const single = opts.sessionIds?.length === 1
  const now = opts.now ?? new Date()
  const longDate = (d: Date) => new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long', year: 'numeric' }).format(d)
  const day = (iso: string, o: Intl.DateTimeFormatOptions) => fmtDay(iso, o)
  const coach = (opts.coachName ?? a.coachName ?? '').trim()

  doc.setProperties({ title: `${t('Piano di allenamento')} - ${sanitizePdfText(a.name)}`, author: coach || 'Training Plan', creator: 'Training Plan', subject: sanitizePdfText(a.focus) })

  // --- primitive ---
  const txt = (s: string, x: number, yy: number, o: { fs: number; bold?: boolean; italic?: boolean; color?: RGB; align?: 'left' | 'center' | 'right' }) => {
    doc.setFont('helvetica', o.bold ? 'bold' : o.italic ? 'italic' : 'normal'); doc.setFontSize(o.fs); doc.setTextColor(...(o.color ?? INK))
    doc.text(sanitizePdfText(s), x, yy, { baseline: 'top', align: o.align ?? 'left' })
  }
  const width = (s: string, fs: number, bold = false) => { doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(fs); return doc.getTextWidth(sanitizePdfText(s)) }
  const wrap = (s: string, fs: number, w: number, style: 'normal' | 'bold' | 'italic' = 'normal'): string[] => {
    if (!s.trim()) return []
    doc.setFont('helvetica', style); doc.setFontSize(fs)
    return doc.splitTextToSize(sanitizePdfText(s), w) as string[]
  }
  const paras = (lines: string[], x: number, yy: number, o: { fs: number; bold?: boolean; italic?: boolean; color?: RGB }) => {
    if (!lines.length) return 0
    doc.setFont('helvetica', o.bold ? 'bold' : o.italic ? 'italic' : 'normal'); doc.setFontSize(o.fs); doc.setTextColor(...(o.color ?? INK))
    doc.text(lines, x, yy, { baseline: 'top' })
    return lines.length * lineH(o.fs)
  }
  const fill = (c: RGB) => doc.setFillColor(...c)
  const stroke = (c: RGB, w = 0.25) => { doc.setDrawColor(...c); doc.setLineWidth(w) }

  // --- intestazione di pagina: titolo, mascotte e nome del coach, settimana e atleta ---
  const TOP = M + 22 // dove parte la tabella
  const MASCOT_H = 21 // mm: dal margine alto fin quasi alla tabella
  const pageHeader = (label: string, value: string) => {
    let rx = W - M
    if (opts.mascotDataUrl) {
      // mascotte a mezzobusto: alta quanto l'intestazione, larga secondo le sue proporzioni
      try {
        const p = doc.getImageProperties(opts.mascotDataUrl), h = MASCOT_H, w = h * (p.width / p.height)
        doc.addImage(opts.mascotDataUrl, 'PNG', W - M - w, M - 3, w, h); rx = W - M - w - 2
      } catch { /* facoltativa */ }
    }
    const coachLine = coach ? `${t('Coach')}: ${coach}` : ''
    if (coachLine) txt(coachLine, rx, M + 2.6, { fs: 9.5, bold: true, color: INK, align: 'right' })
    const titleW = rx - M - (coachLine ? width(coachLine, 9.5, true) + 6 : 0)
    const title = (single ? t('Allenamento') : t('Piano di allenamento settimanale')).toUpperCase()
    let fs = 17; while (fs > 11 && width(title, fs, true) > titleW) fs -= 0.5
    txt(title, M, M + 1, { fs, bold: true, color: HEAD })
    // riga «SETTIMANA: … · ATLETA: …» come su un modulo, con il filetto sotto i valori
    const y0 = M + 12.5
    const field = (lab: string, val: string, x: number, w: number) => {
      txt(`${lab}:`, x, y0, { fs: 9, bold: true })
      const lw = width(`${lab}:`, 9, true) + 1.6
      const v = wrap(val, 9, w - lw)[0] ?? ''
      txt(v, x + lw, y0, { fs: 9 })
      stroke(LINE, 0.3); doc.line(x + lw, y0 + 4.6, x + w, y0 + 4.6)
    }
    field(label, value, M, 78)
    field(t('Atleta').toUpperCase(), [a.name, focusText(a.focus)].filter(Boolean).join(' · '), M + 84, rx - M - 84)
  }
  const tableHead = (yy: number) => {
    fill(HEAD); doc.rect(M, yy, CW, 8, 'F')
    for (const c of COLS) txt(t(c.label).toUpperCase(), COL_X[c.key] + c.w / 2, yy + 2.6, { fs: 7, bold: true, color: [255, 255, 255], align: 'center' })
    stroke([90, 102, 120], 0.2); for (const c of COLS.slice(1)) doc.line(COL_X[c.key], yy, COL_X[c.key], yy + 8)
    return yy + 8
  }

  // --- righe di un giorno: ogni esercizio è una riga, così serie/target/durata stanno allineati al loro esercizio ---
  interface Line { lines: string[]; fs: number; bold?: boolean; italic?: boolean; color?: RGB }
  interface Row { cells: Partial<Record<ColKey, Line>>; span?: boolean /* esercizi su tutte le colonne a destra */; tag?: string; h: number; box?: 'note' | 'fb'; s: WorkoutSession; first?: boolean; last?: boolean; notes?: string[] }
  let K = 1 // scala del testo: si riduce per far stare la settimana in una pagina
  const PX = 1.8
  let PY = 1.3
  const EMPTY_H = () => 10 * K
  const setScale = (k: number) => { K = k; PY = 1.3 * k }
  const cell = (s: string, key: ColKey, fs: number, o: Omit<Line, 'lines' | 'fs'> = {}, w = COL_W[key] - PX * 2): Line => ({ lines: wrap(s, fs, w, o.bold ? 'bold' : o.italic ? 'italic' : 'normal'), fs, ...o })
  const lineHeight = (l?: Line) => (l ? l.lines.length * lineH(l.fs) : 0)
  const rowsOf = (s: WorkoutSession): Row[] => {
    const out: Row[] = []
    const push = (r: Omit<Row, 'h' | 's'>, extra = 0) => out.push({ ...r, s, h: Math.max(...Object.values(r.cells).map(lineHeight), 0) + PY * 2 + extra })
    push({ cells: { ex: cell(s.title || t('Senza titolo'), 'ex', 9 * K, { bold: true }) } })
    const header = (label: string) => push({ cells: { ex: cell(label.toUpperCase(), 'ex', 6.5 * K, { bold: true, color: MUTED }) } }, -0.8)
    const pushBlocks = (list: WorkoutBlock[]) => {
      for (const g of groupBlocks(list)) {
        g.forEach((b, i) => {
          const tag = g.length > 1 ? `${String.fromCharCode(65 + (i % 26))}1` : undefined
          const c = blockCells(b)
          const exW = COL_W.ex - PX * 2 - (tag ? 6 : 0)
          const title = cell(b.title || t('Senza titolo'), 'ex', 8.5 * K, {}, exW)
          const notes = b.notes ? wrap(b.notes, 7.5 * K, exW, 'italic') : []
          const ex: Line = { lines: [...title.lines], fs: 8.5 * K }
          push({ tag, cells: { ex, sets: cell(c.sets, 'sets', 8 * K), target: cell(c.target, 'target', 8 * K), dur: cell(c.dur, 'dur', 8 * K) } }, notes.length ? notes.length * lineH(7.5 * K) + 0.3 : 0)
          if (notes.length) out[out.length - 1]!.notes = notes
        })
      }
    }
    // le schede da fare (anche più di una, es. attivazione + giorno 1 + scarico): ognuna con il suo titolo, dopo i blocchi dell'allenamento
    const sheetList = sheetsOf(s, db.strengthSheets).filter((x) => x.sheet?.blocks.length)
    const shown = new Set(sheetList.map((x) => `${s.id}-sheet-${x.slot}`))
    const blocks = printBlocks(s).filter((b) => !shown.has(b.id))
    const phases = PHASE_ORDER.filter((ph) => blocks.some((b) => b.phase === ph))
    for (const ph of phases) {
      if (phases.length > 1 || ph !== 'main' || sheetList.length) header(t(phaseNames(s.discipline)[ph]))
      pushBlocks(blocks.filter((b) => b.phase === ph))
    }
    for (const { slot, sheet } of sheetList) {
      if (sheetList.length > 1 || blocks.length) header(`${t('Scheda {n}', { n: slot })} · ${sheet!.name}`)
      pushBlocks(PHASE_ORDER.flatMap((ph) => sheet!.blocks.filter((b) => (b.phase ?? 'main') === ph)))
    }
    if (s.coachNotes.trim()) push({ span: true, box: 'note', cells: { ex: { lines: wrap(`${t('Note del coach')}: ${s.coachNotes.trim()}`, 7.5 * K, CW - COL_W.day - COL_W.focus - PX * 4, 'italic'), fs: 7.5 * K, italic: true, color: [70, 76, 86] } } }, 1.4)
    const f = opts.withFeedback ? feedbackSummary(s) : null
    if (f) {
      const w = CW - COL_W.day - COL_W.focus - PX * 4
      const lines = [...wrap(`${t('Feedback').toUpperCase()}: ${f.head}`, 7.5 * K, w, 'bold')]
      const comment = f.comment ? wrap(f.comment, 7.5 * K, w, 'italic') : []
      push({ span: true, box: 'fb', cells: { ex: { lines, fs: 7.5 * K, bold: true } } }, comment.length * lineH(7.5 * K) + 1.4)
      ;out[out.length - 1]!.notes = comment
    }
    out[0]!.first = true; out[out.length - 1]!.last = true
    return out
  }

  // --- disegno di un pezzo di giorno (le righe che stanno nella stessa pagina) ---
  const drawPiece = (date: string, rows: Row[], y0: number, zebra: boolean, cont: boolean) => {
    const h = rows.reduce((n, r) => n + r.h, 0) || EMPTY_H()
    if (zebra) { fill(ZEBRA); doc.rect(M, y0, CW, h, 'F') }
    // focus: fondo tinto del colore della disciplina, per ogni allenamento
    let yy = y0
    for (const r of rows) {
      const color = hexRgb(DISCIPLINE_HEX[r.s.discipline] ?? DISCIPLINE_HEX.potenziamento)
      fill(mix(color, 0.12)); doc.rect(COL_X.focus, yy, COL_W.focus, r.h, 'F')
      fill(color); doc.rect(COL_X.focus, yy, 1.2, r.h, 'F')
      yy += r.h
    }
    // giorno
    txt(day(date, { weekday: 'long' }).toUpperCase(), COL_X.day + PX, y0 + 2, { fs: 8 * K, bold: true })
    txt(cont ? t('(segue)') : day(date, { day: 'numeric', month: 'short' }).replace('.', ''), COL_X.day + PX, y0 + 2 + lineH(8 * K), { fs: 7.5 * K, color: MUTED })
    if (!rows.length) txt(t('Riposo'), COL_X.ex + PX, y0 + 3, { fs: 8 * K, italic: true, color: MUTED })
    yy = y0
    for (const r of rows) {
      const color = hexRgb(DISCIPLINE_HEX[r.s.discipline] ?? DISCIPLINE_HEX.potenziamento)
      if (r.first) {
        const dl = wrap(t((DISCIPLINES[r.s.discipline] ?? DISCIPLINES.potenziamento).label), 7.5 * K, COL_W.focus - PX * 2 - 1.2, 'bold')
        paras(dl, COL_X.focus + PX + 1, yy + PY + 0.4, { fs: 7.5 * K, bold: true, color: [Math.round(color[0] * 0.75), Math.round(color[1] * 0.75), Math.round(color[2] * 0.75)] })
        stroke(LINE, 0.25); if (yy > y0) doc.line(COL_X.focus, yy, M + CW, yy)
      }
      const notes = r.notes ?? []
      if (r.box) {
        const bx = COL_X.ex + 1, bw = M + CW - bx - 1
        if (r.box === 'note') { fill([243, 244, 246]); doc.roundedRect(bx, yy + 0.5, bw, r.h - 1, 1, 1, 'F') }
        else { stroke(color, 0.35); doc.roundedRect(bx, yy + 0.5, bw, r.h - 1, 1, 1, 'S') }
        const l = r.cells.ex!
        let ty = yy + PY + 0.4
        ty += paras(l.lines, COL_X.ex + PX, ty, l)
        if (notes.length) paras(notes, COL_X.ex + PX, ty, { fs: 7.5 * K, italic: true, color: [70, 76, 86] })
      } else {
        let ex = COL_X.ex + PX
        if (r.tag) { fill(color); doc.roundedRect(ex, yy + PY + 0.1, 5, 3.6, 0.8, 0.8, 'F'); txt(r.tag, ex + 2.5, yy + PY + 0.55, { fs: 6.5 * K, bold: true, color: [255, 255, 255], align: 'center' }); ex += 6 }
        for (const k of ['ex', 'sets', 'target', 'dur'] as const) {
          const l = r.cells[k]; if (!l) continue
          const used = paras(l.lines, k === 'ex' ? ex : COL_X[k] + PX, yy + PY, l)
          if (k === 'ex' && notes.length) paras(notes, ex, yy + PY + used + 0.3, { fs: 7.5 * K, italic: true, color: MUTED })
        }
      }
      yy += r.h
    }
    // griglia
    stroke(LINE, 0.3)
    for (const c of COLS.slice(1)) {
      if (c.key === 'ex' || c.key === 'focus') { doc.line(COL_X[c.key], y0, COL_X[c.key], y0 + h); continue }
      // le colonne dei parametri non tagliano le note e il feedback, che vanno su tutta la riga
      let y1 = y0
      for (const r of rows.length ? rows : [{ h, span: false } as Row]) { if (!r.span) doc.line(COL_X[c.key], y1, COL_X[c.key], y1 + r.h); y1 += r.h }
    }
    doc.rect(M, y0, CW, h, 'S')
    return h
  }

  // --- riepilogo della settimana ---
  const summaryLines = (list: WorkoutSession[]) => {
    const km = list.reduce((n, s) => n + (plannedKm(s).km ?? 0), 0)
    const plan = [plural(list.length, T('1 allenamento'), T('{n} allenamenti'))]
    if (km) plan.push(t('{n} km previsti', { n: (Math.round(km * 10) / 10).toString().replace('.', ',') }))
    const goals = list.filter((s) => s.discipline === 'gara').length
    if (goals) plan.push(plural(goals, T('1 gara'), T('{n} gare')))
    const out = [plan.join('   ·   ')]
    if (opts.withFeedback) {
      const done = list.filter((s) => s.status === 'done' || s.status === 'partial')
      const rpes = list.map((s) => s.feedback?.rpe).filter((n): n is number => !!n)
      const dkm = done.reduce((n, s) => n + (s.feedback?.distanceKm ?? 0), 0)
      const min = done.reduce((n, s) => n + (s.feedback?.durationMin ?? 0), 0)
      const fb = [t('Svolti {done} su {total}', { done: done.length, total: list.length })]
      if (dkm) fb.push(t('{n} km fatti', { n: (Math.round(dkm * 10) / 10).toString().replace('.', ',') }))
      if (min) fb.push(t('Tempo {v}', { v: min >= 60 ? `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}'` : `${min}'` }))
      if (rpes.length) fb.push(t('RPE medio {v}', { v: (rpes.reduce((x, y) => x + y, 0) / rpes.length).toFixed(1).replace('.', ',') }))
      out.push(fb.join('   ·   '))
    }
    return out
  }
  const drawSummary = (yy: number, list: WorkoutSession[]) => {
    const lines = summaryLines(list)
    const h = 6 + lines.length * lineH(9) + 2
    stroke(LINE, 0.3); doc.rect(M, yy, CW, h, 'S')
    txt(t('Volume totale').toUpperCase(), M + 3, yy + 2, { fs: 8, bold: true, color: HEAD })
    lines.forEach((l, i) => txt(l, M + 3, yy + 6 + i * lineH(9), { fs: 9, bold: i === 0 }))
    // legenda dei colori delle discipline della settimana
    const used = [...new Set(list.map((s) => s.discipline))]
    let lx = W - M - 3
    for (const d of used.reverse()) {
      const lab = t((DISCIPLINES[d] ?? DISCIPLINES.potenziamento).label)
      const w = width(lab, 7) + 4.5
      lx -= w
      fill(hexRgb(DISCIPLINE_HEX[d] ?? DISCIPLINE_HEX.potenziamento)); doc.rect(lx, yy + 2.6, 2.4, 2.4, 'F')
      txt(lab, lx + 3.4, yy + 2.1, { fs: 7, color: MUTED })
      lx -= 2.5
    }
    return h
  }

  // --- composizione: una settimana per pagina ---
  const LIMIT = H - 18
  const weekValue = (start: string, i: number) => {
    const end = addDays(start, 6)
    const range = `${day(start, start.slice(0, 7) === end.slice(0, 7) ? { day: 'numeric' } : { day: 'numeric', month: 'short' }).replace('.', '')} - ${day(end, { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '')}`
    return weeks.length > 1 ? `${t('{n} di {total}', { n: i + 1, total: weeks.length })} · ${range}` : range
  }
  if (!weeks.length) {
    pageHeader(t('Settimana').toUpperCase(), '')
    txt(t('Nessun allenamento in programma.'), M, TOP + 4, { fs: 11, italic: true, color: MUTED })
  }
  weeks.forEach((w, wi) => {
    if (wi) doc.addPage()
    const label = single ? t('Data').toUpperCase() : t('Settimana').toUpperCase()
    const value = single ? day(w.sessions[0]!.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : weekValue(w.start, wi)
    pageHeader(label, value)
    let y = tableHead(TOP)
    const dates = single ? [w.sessions[0]!.date] : Array.from({ length: 7 }, (_, k) => addDays(w.start, k))
    // la settimana sta in una pagina: se serve il testo si rimpicciolisce (fino al 70%), poi si va a capo pagina
    const room = LIMIT - y - (single ? 0 : 6 + summaryLines(w.sessions).length * lineH(9) + 2 + 4)
    const weekH = () => dates.reduce((n, d) => n + (w.sessions.filter((s) => s.date === d).flatMap(rowsOf).reduce((m, r) => m + r.h, 0) || EMPTY_H()), 0)
    for (const k of [1, 0.93, 0.86, 0.8, 0.75, 0.7]) { setScale(k); if (weekH() <= room) break }
    dates.forEach((date, di) => {
      const rows = w.sessions.filter((s) => s.date === date).flatMap(rowsOf)
      const total = rows.reduce((n, r) => n + r.h, 0) || EMPTY_H()
      if (y + total > LIMIT && total <= LIMIT - TOP - 8) { doc.addPage(); pageHeader(label, value); y = tableHead(TOP) }
      // un giorno più lungo di una pagina si spezza tra le righe
      let rest = rows, cont = false
      do {
        let n = 0, h = 0
        while (n < rest.length && y + h + rest[n]!.h <= LIMIT) { h += rest[n]!.h; n++ }
        if (!n && rest.length) {
          if (y > TOP + 8) { doc.addPage(); pageHeader(label, value); y = tableHead(TOP); continue }
          n = 1 // una sola riga più alta di una pagina: si disegna lo stesso
        }
        y += drawPiece(date, rest.slice(0, n), y, di % 2 === 1, cont)
        rest = rest.slice(n); cont = true
        if (rest.length) { doc.addPage(); pageHeader(label, value); y = tableHead(TOP) }
      } while (rest.length)
    })
    if (!single) {
      const need = 6 + summaryLines(w.sessions).length * lineH(9) + 2 + 4
      if (y + need > LIMIT) { doc.addPage(); pageHeader(label, value); y = TOP }
      drawSummary(y + 4, w.sessions)
    }
  })

  // --- piè di pagina, a fine lavoro quando si sa quante pagine sono ---
  const pages = doc.getNumberOfPages()
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p)
    stroke(LINE); doc.line(M, H - 12.5, W - M, H - 12.5)
    let fx = M
    if (opts.logoDataUrl) { try { doc.addImage(opts.logoDataUrl, 'PNG', M, H - 11.2, 4, 4); fx = M + 5.5 } catch { /* facoltativo */ } }
    txt(`Training Plan · ${t('Generato il {d}', { d: longDate(now) })}`, fx, H - 10.5, { fs: 8, color: MUTED })
    txt(a.name, W / 2, H - 10.5, { fs: 8, color: MUTED, align: 'center' })
    txt(t('Pagina {n} di {total}', { n: p, total: pages }), W - M, H - 10.5, { fs: 8, color: MUTED, align: 'right' })
  }
  return doc.output('blob')
}
