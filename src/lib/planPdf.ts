import type { jsPDF } from 'jspdf'
import { locale, T, t } from '../i18n'
import type { Discipline, TrainingPlanDatabase, WorkoutBlock, WorkoutSession } from '../types'
import { getGroupColor } from './branding'
import { addDays, fmtDay, weekStart } from './dates'
import { focusText } from './labels'
import { DISCIPLINES, FEELS, PHASE_ORDER, PHASES, STATUS_LABEL } from './disciplines'
import { groupBlocks } from './timer'

/**
 * PDF del piano completo, pensato per la stampa: pagina bianca, solo filetti colorati (ogni colore ha anche l'etichetta
 * scritta, quindi si legge anche in bianco e nero). A4 verticale, settimane → allenamenti → blocchi, piè di pagina su ogni pagina.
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
  strength: '#d97706', power_plyo: '#2563eb', agility_footwork: '#ea580c', tennis_conditioning: '#0d9488',
  mobility_prehab: '#16a34a', ergo: '#0891b2', recovery: '#65a30d', other: '#64748b',
  run_quality: '#ea580c', run_long: '#0d9488', hyrox: '#2563eb',
}
export const INK: RGB = [31, 34, 38]
export const MUTED: RGB = [105, 112, 122]
export const LINE: RGB = [214, 218, 224]
export const SOFT: RGB = [243, 244, 246]
export type RGB = [number, number, number]
export const hexRgb = (hex: string): RGB => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]

export const W = 210, H = 297, M = 14, CW = W - M * 2
const BOTTOM = H - 18 // sotto questa quota c'è il piè di pagina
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

const plural = (n: number, one: string, many: string) => (n === 1 ? t(one) : t(many, { n }))

/** Crea il PDF del piano completo (tutti gli allenamenti, in ordine di data). */
export async function buildPlanPdf(db: TrainingPlanDatabase, opts: PlanPdfOptions = {}): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const doc: jsPDF = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  doc.setLineHeightFactor(LH)

  const a = db.athlete
  const isGroup = a.targetKind === 'group'
  const accent = hexRgb(getGroupColor(a.color, isGroup).hex)
  const sessions = sessionsForPdf(db, opts)
  const weeks = groupByWeek(sessions)
  const total = sessions.length
  const single = opts.sessionIds?.length === 1
  const now = opts.now ?? new Date()
  const longDate = (d: Date) => new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long', year: 'numeric' }).format(d)
  const day = (iso: string, o: Intl.DateTimeFormatOptions) => fmtDay(iso, o)

  doc.setProperties({ title: `${t('Piano di allenamento')} - ${sanitizePdfText(a.name)}`, author: 'FM Coach', creator: 'FM Coach', subject: sanitizePdfText(a.focus) })

  // --- primitive ---
  const txt = (s: string, x: number, yy: number, o: { fs: number; bold?: boolean; italic?: boolean; color?: RGB; align?: 'left' | 'center' | 'right' }) => {
    doc.setFont('helvetica', o.bold ? 'bold' : o.italic ? 'italic' : 'normal'); doc.setFontSize(o.fs); doc.setTextColor(...(o.color ?? INK))
    doc.text(sanitizePdfText(s), x, yy, { baseline: 'top', align: o.align ?? 'left' })
  }
  const wrap = (s: string, fs: number, width: number, style: 'normal' | 'bold' | 'italic' = 'normal'): string[] => {
    doc.setFont('helvetica', style); doc.setFontSize(fs)
    return doc.splitTextToSize(sanitizePdfText(s), width) as string[]
  }
  const paras = (lines: string[], x: number, yy: number, o: { fs: number; bold?: boolean; italic?: boolean; color?: RGB }) => {
    doc.setFont('helvetica', o.bold ? 'bold' : o.italic ? 'italic' : 'normal'); doc.setFontSize(o.fs); doc.setTextColor(...(o.color ?? INK))
    doc.text(lines, x, yy, { baseline: 'top' })
    return lines.length * lineH(o.fs)
  }
  const fill = (c: RGB) => doc.setFillColor(...c)
  const stroke = (c: RGB, w = 0.25) => { doc.setDrawColor(...c); doc.setLineWidth(w) }

  let y = M
  // sessione in corso: serve per riprendere l'intestazione («segue») e il filetto laterale dopo un salto pagina
  let cur: { s: WorkoutSession; color: RGB } | null = null
  let stripTop = 0

  const endStrip = () => {
    if (cur && y > stripTop) { fill(cur.color); doc.rect(M, stripTop, 1.3, y - stripTop, 'F') }
  }
  const pageBreak = () => {
    endStrip()
    doc.addPage(); y = M
    if (cur) {
      stripTop = y
      txt(`${cur.s.title || t('Senza titolo')}  ${t('(segue)')}`, M + 5, y, { fs: 8.5, italic: true, color: MUTED })
      y += lineH(8.5) + 2
    }
  }
  const ensure = (h: number) => { if (y + h > BOTTOM) pageBreak() }

  // --- intestazione (prima pagina) ---
  const header = () => {
    let x = M
    if (opts.logoDataUrl) {
      try { doc.addImage(opts.logoDataUrl, 'PNG', M, y, 15, 15); x = M + 19 } catch { /* il logo è facoltativo */ }
    }
    txt(t('Piano di allenamento').toUpperCase(), x, y + 0.5, { fs: 8, bold: true, color: accent })
    const nameLines = wrap(a.name, 21, CW - (x - M) - 48, 'bold')
    y += lineH(8) + 1
    y += paras(nameLines.slice(0, 2), x, y, { fs: 21, bold: true })
    const sub = [focusText(a.focus), a.coachName].filter(Boolean).join('  ·  ')
    if (sub) y += paras(wrap(sub, 10, CW - (x - M) - 48), x, y + 0.5, { fs: 10, color: MUTED }) + 0.5
    // colonna destra: marchio e data
    txt('FM Coach', W - M, M + 0.5, { fs: 10, bold: true, align: 'right' })
    txt('fm-coach.it', W - M, M + 5.2, { fs: 8, color: MUTED, align: 'right' })
    txt(t('Generato il {d}', { d: longDate(now) }), W - M, M + 9.2, { fs: 8, color: MUTED, align: 'right' })
    y = Math.max(y, M + 15) + 2.5
    fill(accent); doc.rect(M, y, CW, 1, 'F'); y += 4.5
    // riepilogo
    const first = sessions[0]?.date, last = sessions.length ? sessions[sessions.length - 1].date : undefined
    const parts = [plural(total, T('1 allenamento'), T('{n} allenamenti'))]
    if (!single) parts.push(plural(weeks.length, T('1 settimana'), T('{n} settimane')))
    if (first && last) parts.push(first === last ? day(first, { day: 'numeric', month: 'long', year: 'numeric' }) : `${day(first, { day: 'numeric', month: 'long', year: 'numeric' })} - ${day(last, { day: 'numeric', month: 'long', year: 'numeric' })}`)
    if (opts.withFeedback) {
      const done = sessions.filter((s) => s.status === 'done' || s.status === 'partial').length
      const rpes = sessions.map((s) => s.feedback?.rpe).filter((n): n is number => !!n)
      parts.push(t('Svolti {done} su {total}', { done, total }))
      if (rpes.length) parts.push(t('RPE medio {v}', { v: (rpes.reduce((x, y) => x + y, 0) / rpes.length).toFixed(1).replace('.', ',') }))
    }
    txt(parts.join('   |   '), M, y, { fs: 9.5, bold: true })
    y += lineH(9.5) + 1
    if (isGroup && a.members?.length) y += paras(wrap(`${t('Componenti')}: ${a.members.join(', ')}`, 8.5, CW), M, y, { fs: 8.5, color: MUTED }) + 0.5
    if (a.schedule) y += paras(wrap(`${t('Orari')}: ${a.schedule}`, 8.5, CW), M, y, { fs: 8.5, color: MUTED }) + 0.5
    y += 3
  }

  // --- blocchi ---
  const BX = M + 5          // inizio colonna del contenuto di un allenamento
  const BW = CW - 5         // larghezza del contenuto
  const rowGeometry = (b: WorkoutBlock, tag: string | null, inSuper: boolean) => {
    const indent = inSuper ? 6 : 0
    const tagW = tag ? 8 : 0
    const w = BW - indent - tagW
    const title = wrap(b.title || t('Senza titolo'), 9.5, w, 'bold')
    const params = blockLine(b) ? wrap(blockLine(b), 8.5, w) : []
    const notes = b.notes ? wrap(b.notes, 8.5, w, 'italic') : []
    const h = title.length * lineH(9.5) + (params.length ? params.length * lineH(8.5) + 0.4 : 0) + (notes.length ? notes.length * lineH(8.5) + 0.4 : 0) + 1.6
    return { indent, tagW, title, params, notes, h }
  }
  const drawRow = (b: WorkoutBlock, tag: string | null, inSuper: boolean, color: RGB) => {
    const g = rowGeometry(b, tag, inSuper)
    ensure(g.h)
    const x = BX + g.indent + g.tagW
    if (tag) { fill(color); doc.roundedRect(BX + g.indent, y + 0.15, 6.2, 4.3, 0.9, 0.9, 'F'); txt(tag, BX + g.indent + 3.1, y + 0.75, { fs: 7.5, bold: true, color: [255, 255, 255], align: 'center' }) }
    let yy = y
    yy += paras(g.title, x, yy, { fs: 9.5, bold: true })
    if (g.params.length) yy += paras(g.params, x, yy + 0.4, { fs: 8.5, color: [70, 76, 86] }) + 0.4
    if (g.notes.length) yy += paras(g.notes, x, yy + 0.4, { fs: 8.5, italic: true, color: MUTED }) + 0.4
    y += g.h
  }

  // --- riquadro del feedback dell'atleta (solo con withFeedback e solo per gli allenamenti già svolti) ---
  const feedbackBox = (s: WorkoutSession) => {
    if (!opts.withFeedback) return null
    const f = feedbackSummary(s)
    if (!f) return null
    const head = wrap(f.head, 8.5, BW - 6, 'bold')
    const comment = f.comment ? wrap(f.comment, 8.5, BW - 6, 'italic') : []
    return { head, comment, h: lineH(7) + 0.6 + head.length * lineH(8.5) + (comment.length ? comment.length * lineH(8.5) + 0.4 : 0) + 4.4 }
  }

  // --- altezza di un allenamento (per non spezzarlo tra due pagine quando entra in una pagina intera) ---
  const sessionHeight = (s: WorkoutSession): number => {
    const titleLines = wrap(s.title || t('Senza titolo'), 12, BW - 22, 'bold')
    let h = Math.max(Math.max(titleLines.length * lineH(12) + lineH(8.5) + 1.5, 11), 12.5)
    for (const ph of PHASE_ORDER) {
      const list = s.blocks.filter((b) => b.phase === ph)
      if (!list.length) continue
      h += lineH(7.5) + 1
      for (const g of groupBlocks(list)) {
        if (g.length > 1) h += lineH(6.5) + 0.6
        g.forEach((b, i) => { h += rowGeometry(b, g.length > 1 ? `${String.fromCharCode(65 + (i % 26))}1` : null, g.length > 1).h })
      }
      h += 0.8
    }
    if (s.coachNotes.trim()) h += wrap(s.coachNotes, 8.5, BW - 6).length * lineH(8.5) + lineH(7.5) + 4.2 + 1
    const fbk = feedbackBox(s)
    if (fbk) h += fbk.h + 1
    return h + 4.5
  }
  const PAGE_ROOM = BOTTOM - M

  // --- allenamento ---
  const drawSession = (s: WorkoutSession) => {
    const color = hexRgb(DISCIPLINE_HEX[s.discipline] ?? DISCIPLINE_HEX.other)
    const dInfo = DISCIPLINES[s.discipline] ?? DISCIPLINES.other
    const titleLines = wrap(s.title || t('Senza titolo'), 12, BW - 22, 'bold')
    const headH = Math.max(titleLines.length * lineH(12) + lineH(8.5) + 1.5, 11)
    if (sessionHeight(s) <= PAGE_ROOM && y + sessionHeight(s) > BOTTOM) pageBreak() // entra in una pagina: la porto tutta sulla pagina nuova
    const firstPhase = PHASE_ORDER.find((ph) => s.blocks.some((b) => b.phase === ph))
    const firstBlock = firstPhase ? groupBlocks(s.blocks.filter((b) => b.phase === firstPhase))[0][0] : null
    // l'intestazione non resta mai sola in fondo alla pagina: deve starci anche il primo blocco
    ensure(headH + 3 + (firstBlock ? lineH(7.5) + 1 + rowGeometry(firstBlock, null, false).h : 0))
    cur = { s, color }; stripTop = y
    // data a calendario (giorno grande + giorno della settimana) e titolo
    txt(day(s.date, { weekday: 'short' }).replace('.', '').toUpperCase(), BX + 8, y, { fs: 7, bold: true, color: MUTED, align: 'center' })
    txt(day(s.date, { day: 'numeric' }), BX + 8, y + 2.7, { fs: 15, bold: true, color, align: 'center' })
    txt(day(s.date, { month: 'short' }).replace('.', ''), BX + 8, y + 9.2, { fs: 7, color: MUTED, align: 'center' })
    const tx = BX + 20
    let yy = y
    yy += paras(titleLines, tx, yy, { fs: 12, bold: true })
    // la disciplina è scritta (non solo colorata): si legge anche in bianco e nero
    fill(color); doc.rect(tx, yy + 0.9, 2.2, 2.2, 'F')
    txt(t(dInfo.label), tx + 3.6, yy + 0.45, { fs: 8.5, bold: true, color: [70, 76, 86] })
    y += Math.max(headH, 12.5)

    for (const ph of PHASE_ORDER) {
      const list = s.blocks.filter((b) => b.phase === ph)
      if (!list.length) continue
      const groups = groupBlocks(list)
      ensure(lineH(7.5) + 1 + rowGeometry(groups[0][0], null, false).h)
      txt(t(PHASES[ph]).toUpperCase(), BX, y, { fs: 7.5, bold: true, color: MUTED })
      stroke(LINE); doc.line(BX + 32, y + 1.4, M + CW, y + 1.4)
      y += lineH(7.5) + 1
      for (const g of groups) {
        if (g.length === 1) { drawRow(g[0], null, false, color); continue }
        // superset: A1, B1, … con un filetto a sinistra e l'etichetta
        const idx = (i: number) => `${String.fromCharCode(65 + (i % 26))}1`
        ensure(lineH(7) + 1 + rowGeometry(g[0], idx(0), true).h)
        txt(t('Superset').toUpperCase(), BX, y, { fs: 6.5, bold: true, color })
        y += lineH(6.5) + 0.6
        const top = y
        g.forEach((b, i) => drawRow(b, idx(i), true, color))
        stroke(color, 0.6); doc.line(BX + 1.2, top, BX + 1.2, y - 1.2)
      }
      y += 0.8
    }
    if (s.coachNotes.trim()) {
      const note = wrap(s.coachNotes, 8.5, BW - 6)
      const h = note.length * lineH(8.5) + lineH(7.5) + 4.2
      ensure(h)
      fill(SOFT); doc.roundedRect(BX, y, BW, h, 1.4, 1.4, 'F')
      txt(t('Note del coach').toUpperCase(), BX + 3, y + 2, { fs: 7, bold: true, color: MUTED })
      paras(note, BX + 3, y + 2 + lineH(7.5) + 0.4, { fs: 8.5 })
      y += h + 1
    }
    const fbk = feedbackBox(s)
    if (fbk) {
      ensure(fbk.h)
      stroke(LINE, 0.35); doc.roundedRect(BX, y, BW, fbk.h, 1.4, 1.4, 'S')
      txt(t('Feedback').toUpperCase(), BX + 3, y + 2, { fs: 7, bold: true, color: MUTED })
      let yy = y + 2 + lineH(7) + 0.6
      yy += paras(fbk.head, BX + 3, yy, { fs: 8.5, bold: true })
      if (fbk.comment.length) paras(fbk.comment, BX + 3, yy + 0.4, { fs: 8.5, italic: true, color: [70, 76, 86] })
      y += fbk.h + 1
    }
    endStrip(); cur = null
    y += 4.5
  }

  // --- composizione ---
  header()
  if (!weeks.length) txt(t('Nessun allenamento in programma.'), M, y, { fs: 11, italic: true, color: MUTED })
  weeks.forEach((w, i) => {
    if (!single) { // un allenamento stampato da solo non ha l'intestazione della settimana
      const firstH = sessionHeight(w.sessions[0])
      ensure(firstH <= PAGE_ROOM - 11 ? 11 + firstH : 32) // l'intestazione della settimana non resta mai sola in fondo: ci deve stare il primo allenamento
      fill(SOFT); doc.roundedRect(M, y, CW, 7, 1.4, 1.4, 'F')
      const range = `${day(w.start, { day: 'numeric', month: 'short' })} - ${day(addDays(w.start, 6), { day: 'numeric', month: 'short' })}`
      txt(`${t('Settimana {n}', { n: i + 1 })}  |  ${range}`, M + 3, y + 1.6, { fs: 9.5, bold: true })
      txt(plural(w.sessions.length, T('1 allenamento'), T('{n} allenamenti')), W - M - 3, y + 1.7, { fs: 8.5, color: MUTED, align: 'right' })
      y += 7 + 3.5
    }
    w.sessions.forEach(drawSession)
  })

  // --- piè di pagina, a fine lavoro quando si sa quante pagine sono ---
  const pages = doc.getNumberOfPages()
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p)
    stroke(LINE); doc.line(M, H - 12.5, W - M, H - 12.5)
    txt('FM Coach  ·  fm-coach.it', M, H - 10.5, { fs: 8, color: MUTED })
    txt(a.name, W / 2, H - 10.5, { fs: 8, color: MUTED, align: 'center' })
    txt(t('Pagina {n} di {total}', { n: p, total: pages }), W - M, H - 10.5, { fs: 8, color: MUTED, align: 'right' })
  }
  return doc.output('blob')
}
