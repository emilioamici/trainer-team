import type { jsPDF } from 'jspdf'
import { locale, t } from '../i18n'
import type { TrainingPlanDatabase, WorkoutSession } from '../types'
import { getGroupColor } from './branding'
import { fmtDay } from './dates'
import { focusText } from './labels'
import { hexRgb, INK, LH, LINE, MUTED, sanitizePdfText, SOFT, sessionsForPdf, type PlanPdfOptions, type RGB } from './planPdf'

/**
 * Registro presenze di un gruppo, da stampare: A4 orizzontale, una riga per ogni componente e una colonna per ogni allenamento
 * (pallino = presente, trattino = assente), con il totale e la percentuale. Gli allenamenti senza presenze registrate si
 * segnano «n.r.» e non contano nei totali.
 */
const W = 297, H = 210, M = 12
const NAME_W = 50, COL_W = 10, TOT_W = 16, ROW_H = 6.4, HEAD_H = 12
const COLS_PER_PAGE = Math.floor((W - M * 2 - NAME_W - TOT_W * 2) / COL_W)

/** I componenti: quelli del gruppo, più chi compare nelle presenze ma non è più in elenco. */
export const registerMembers = (db: TrainingPlanDatabase, sessions: WorkoutSession[]): string[] => {
  const base = db.athlete.members ?? []
  const extra = [...new Set(sessions.flatMap((s) => s.attendance ?? []).filter((n) => !base.includes(n)))].sort((a, b) => a.localeCompare(b))
  return [...base, ...extra]
}
export const isRecorded = (s: WorkoutSession) => (s.attendance?.length ?? 0) > 0

export interface MemberTotals { name: string; present: number; recorded: number; pct: number }
export const attendanceTotals = (members: string[], sessions: WorkoutSession[]): MemberTotals[] => {
  const rec = sessions.filter(isRecorded)
  return members.map((name) => {
    const present = rec.filter((s) => s.attendance!.includes(name)).length
    return { name, present, recorded: rec.length, pct: rec.length ? Math.round((present / rec.length) * 100) : 0 }
  })
}

export async function buildAttendancePdf(db: TrainingPlanDatabase, opts: PlanPdfOptions = {}): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const doc: jsPDF = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true })
  doc.setLineHeightFactor(LH)
  const a = db.athlete
  const accent = hexRgb(getGroupColor(a.color, true).hex)
  const sessions = sessionsForPdf(db, opts)
  const members = registerMembers(db, sessions)
  const totals = attendanceTotals(members, sessions)
  const now = opts.now ?? new Date()
  const longDate = (d: Date) => new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long', year: 'numeric' }).format(d)

  const txt = (s: string, x: number, y: number, o: { fs: number; bold?: boolean; color?: RGB; align?: 'left' | 'center' | 'right' }) => {
    doc.setFont('helvetica', o.bold ? 'bold' : 'normal'); doc.setFontSize(o.fs); doc.setTextColor(...(o.color ?? INK))
    doc.text(sanitizePdfText(s), x, y, { baseline: 'top', align: o.align ?? 'left' })
  }
  const clip = (s: string, w: number, fs: number, bold = false) => { // un nome troppo lungo si accorcia con «…» invece di invadere la colonna accanto
    doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(fs)
    let out = sanitizePdfText(s)
    while (out.length > 1 && doc.getTextWidth(out) > w) out = out.slice(0, -1)
    return out === sanitizePdfText(s) ? out : `${out.trimEnd()}...`
  }

  doc.setProperties({ title: `${t('Registro presenze')} - ${sanitizePdfText(a.name)}`, author: 'FM Coach', creator: 'FM Coach' })

  const header = (): number => {
    let x = M
    if (opts.logoDataUrl) { try { doc.addImage(opts.logoDataUrl, 'PNG', M, M - 2, 13, 13); x = M + 17 } catch { /* il logo è facoltativo */ } }
    txt(t('Registro presenze').toUpperCase(), x, M - 1.5, { fs: 8, bold: true, color: accent })
    txt(a.name, x, M + 3, { fs: 18, bold: true })
    const sub = [focusText(a.focus), a.schedule].filter(Boolean).join('  ·  ')
    if (sub) txt(sub, x, M + 11, { fs: 9, color: MUTED })
    txt('FM Coach', W - M, M - 1.5, { fs: 10, bold: true, align: 'right' })
    txt('fm-coach.it', W - M, M + 3.2, { fs: 8, color: MUTED, align: 'right' })
    txt(t('Generato il {d}', { d: longDate(now) }), W - M, M + 7.2, { fs: 8, color: MUTED, align: 'right' })
    doc.setFillColor(...accent); doc.rect(M, M + 15.5, W - M * 2, 0.9, 'F')
    return M + 20
  }

  const rec = sessions.filter(isRecorded)
  const chunks: WorkoutSession[][] = []
  for (let i = 0; i < Math.max(sessions.length, 1); i += COLS_PER_PAGE) chunks.push(sessions.slice(i, i + COLS_PER_PAGE))
  const bodyTop = M + 20
  const rowsPerPage = Math.floor((H - 18 - bodyTop - HEAD_H) / ROW_H)

  let first = true
  for (const cols of chunks) {
    for (let r0 = 0; r0 < Math.max(members.length, 1); r0 += rowsPerPage) {
      if (!first) doc.addPage()
      first = false
      let y = header()
      if (!sessions.length || !members.length) { txt(t('Nessuna presenza da mostrare.'), M, y + 2, { fs: 11, color: MUTED }); continue }
      const rows = members.slice(r0, r0 + rowsPerPage)
      // intestazione della tabella: giorno della settimana, data, e «n.r.» se le presenze non sono state registrate
      doc.setFillColor(...SOFT); doc.rect(M, y, W - M * 2, HEAD_H, 'F')
      txt(t('Componente'), M + 2, y + 4.2, { fs: 8, bold: true, color: MUTED })
      cols.forEach((s, i) => {
        const cx = M + NAME_W + i * COL_W + COL_W / 2
        txt(fmtDay(s.date, { weekday: 'short' }).replace('.', ''), cx, y + 1.6, { fs: 6.5, color: MUTED, align: 'center' })
        txt(fmtDay(s.date, { day: 'numeric', month: 'numeric' }), cx, y + 4.6, { fs: 7.5, bold: true, align: 'center' })
        if (!isRecorded(s)) txt('n.r.', cx, y + 8.2, { fs: 6, color: MUTED, align: 'center' })
      })
      const tx = M + NAME_W + COLS_PER_PAGE * COL_W
      txt(t('Presenze'), tx + TOT_W / 2, y + 4.2, { fs: 8, bold: true, color: MUTED, align: 'center' })
      txt('%', tx + TOT_W + TOT_W / 2, y + 4.2, { fs: 8, bold: true, color: MUTED, align: 'center' })
      y += HEAD_H
      rows.forEach((name, ri) => {
        const ry = y + ri * ROW_H
        if (ri % 2 === 1) { doc.setFillColor(248, 249, 250); doc.rect(M, ry, W - M * 2, ROW_H, 'F') }
        txt(clip(name, NAME_W - 4, 9, true), M + 2, ry + 1.7, { fs: 9, bold: true })
        const att = (s: WorkoutSession) => (s.attendance ?? []).includes(name)
        cols.forEach((s, i) => {
          const cx = M + NAME_W + i * COL_W + COL_W / 2, cy = ry + ROW_H / 2
          if (!isRecorded(s)) return
          if (att(s)) { doc.setFillColor(...accent); doc.circle(cx, cy, 1.6, 'F') }
          else { doc.setDrawColor(...MUTED); doc.setLineWidth(0.3); doc.line(cx - 1.4, cy, cx + 1.4, cy) }
        })
        const tt = totals[members.indexOf(name)]
        txt(tt.recorded ? `${tt.present}/${tt.recorded}` : '-', tx + TOT_W / 2, ry + 1.8, { fs: 8.5, bold: true, align: 'center' })
        txt(tt.recorded ? `${tt.pct}%` : '-', tx + TOT_W + TOT_W / 2, ry + 1.8, { fs: 8.5, align: 'center' })
      })
      doc.setDrawColor(...LINE); doc.setLineWidth(0.25); doc.line(M, y + rows.length * ROW_H, W - M, y + rows.length * ROW_H)
      // legenda e riepilogo
      const ly = y + rows.length * ROW_H + 3
      doc.setFillColor(...accent); doc.circle(M + 2, ly + 1.3, 1.3, 'F')
      txt(t('presente'), M + 5, ly, { fs: 8, color: MUTED })
      doc.setDrawColor(...MUTED); doc.setLineWidth(0.3); doc.line(M + 24, ly + 1.3, M + 27, ly + 1.3)
      txt(t('assente'), M + 29, ly, { fs: 8, color: MUTED })
      txt(`n.r. = ${t('presenze non registrate')}`, M + 50, ly, { fs: 8, color: MUTED })
      const avg = totals.filter((x) => x.recorded).length ? Math.round(totals.reduce((acc, x) => acc + x.pct, 0) / totals.filter((x) => x.recorded).length) : null
      if (avg !== null) txt(`${t('Presenza media')}: ${avg}%  ·  ${t('{n} allenamenti con presenze', { n: rec.length })}`, W - M, ly, { fs: 8, bold: true, align: 'right' })
    }
  }

  const pages = doc.getNumberOfPages()
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p)
    doc.setDrawColor(...LINE); doc.setLineWidth(0.25); doc.line(M, H - 11, W - M, H - 11)
    txt('FM Coach  ·  fm-coach.it', M, H - 9, { fs: 8, color: MUTED })
    txt(a.name, W / 2, H - 9, { fs: 8, color: MUTED, align: 'center' })
    txt(t('Pagina {n} di {total}', { n: p, total: pages }), W - M, H - 9, { fs: 8, color: MUTED, align: 'right' })
  }
  return doc.output('blob')
}
