import { writeFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { setLangPref } from '../i18n'
import { blankSession, newAthlete, newDb, upsertSession } from './db'
import { blockLine, buildPlanPdf, feedbackSummary, groupByWeek, planPdfFileName, sanitizePdfText, sessionsForPdf } from './planPdf'
import { attendanceTotals, buildAttendancePdf, isRecorded, registerMembers } from './attendancePdf'
import { sampleDb } from './sample'
import type { WorkoutBlock } from '../types'

beforeAll(() => setLangPref('it')) // in Node la lingua automatica sarebbe l'inglese

const blk = (o: Partial<WorkoutBlock>): WorkoutBlock => ({ id: 'b', phase: 'main', title: 'x', ...o })
const pageCount = async (blob: Blob) => (Buffer.from(await blob.arrayBuffer()).toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) ?? []).length

describe('testo del PDF', () => {
  it('lascia gli accenti e la punteggiatura tipografica comune', () => {
    const s = 'dell’atleta – 4 × 8 · Rec 90\'\' … «x» “y” à è ì ò ù é ñ ü ç € °'
    expect(sanitizePdfText(s)).toBe(s)
  })
  it('sostituisce o toglie ciò che il font non sa disegnare (emoji, frecce, simboli)', () => {
    expect(sanitizePdfText('Corsa 🏃 → ✓ ⋮ ★')).toBe('Corsa  -> v : *')
    expect(sanitizePdfText('a b\tc\r\nd')).toBe('a b c\nd')
    expect(sanitizePdfText('日本語')).toBe('')
  })
})

describe('contenuto del PDF', () => {
  it('riga dei parametri come nell’app, con distanza, ritmo e zona in più', () => {
    expect(blockLine(blk({ sets: '4', reps: '8', load: '12 kg', rest: "90''" }))).toBe("4 × 8 · 12 kg · Rec 90''")
    expect(blockLine(blk({ distance: '400 m', pace: '4:05 /km', zone: 'Z4' }))).toBe('400 m · 4:05 /km · Z4')
    expect(blockLine(blk({ sets: '3' }))).toBe('3 serie'); expect(blockLine(blk({ reps: '10' }))).toBe('10 rip.')
    expect(blockLine(blk({}))).toBe('')
  })
  it('raggruppa per settimana (lunedì) in ordine di data', () => {
    const db0 = newDb(newAthlete('Anna'), 'x')
    let db = db0
    for (const d of ['2026-03-11', '2026-03-02', '2026-03-09', '2026-03-03']) db = upsertSession(db, { ...blankSession(d, 'coach'), title: d }, 'x')
    const w = groupByWeek(db.sessions)
    expect(w.map((x) => x.start)).toEqual(['2026-03-02', '2026-03-09'])
    expect(w[0].sessions.map((s) => s.date)).toEqual(['2026-03-02', '2026-03-03'])
    expect(w[1].sessions.map((s) => s.date)).toEqual(['2026-03-09', '2026-03-11'])
  })
  it('nome file senza accenti né spazi', () => {
    expect(planPdfFileName(newDb(newAthlete('Giulia Perché (U16)'), 'x'))).toBe('giulia-perche-u16-piano.pdf')
    expect(planPdfFileName(newDb(newAthlete('???'), 'x'))).toBe('piano-piano.pdf')
  })
})

describe('creazione del PDF', () => {
  it('un piano vero (demo) diventa un PDF di più pagine', async () => {
    const blob = await buildPlanPdf(sampleDb(1), { now: new Date('2026-12-02T10:00:00') })
    expect(blob.type).toBe('application/pdf')
    const head = Buffer.from(await blob.arrayBuffer()).subarray(0, 5).toString('latin1')
    expect(head).toBe('%PDF-')
    expect(await pageCount(blob)).toBeGreaterThanOrEqual(2)
    if (process.env.PDF_OUT) writeFileSync(process.env.PDF_OUT, Buffer.from(await blob.arrayBuffer()))
  })
  it('un piano vuoto si crea lo stesso (una pagina)', async () => {
    const blob = await buildPlanPdf(newDb(newAthlete('Anna'), 'x'))
    expect(await pageCount(blob)).toBe(1)
  })
})

describe('PDF: periodo, singolo allenamento, feedback', () => {
  const db = sampleDb(1)
  it('sessionsForPdf: per periodo (estremi inclusi) o per id, sempre in ordine di data', () => {
    const all = sessionsForPdf(db)
    expect(all.length).toBe(db.sessions.length); expect(all.map((s) => s.date)).toEqual([...all.map((s) => s.date)].sort())
    const week = sessionsForPdf(db, { from: all[0].date, to: all[0].date })
    expect(week.length).toBeGreaterThanOrEqual(1); expect(week.every((s) => s.date === all[0].date)).toBe(true)
    const one = sessionsForPdf(db, { sessionIds: [all[3].id, 'non-esiste'] })
    expect(one.map((s) => s.id)).toEqual([all[3].id])
  })
  it('feedbackSummary: riga con stato, durata, distanza, ritmo, RPE e sensazione; niente per da fare', () => {
    const base = sampleDb(1).sessions[0]
    expect(feedbackSummary({ ...base, status: 'planned', feedback: null })).toBeNull()
    const f = feedbackSummary({ ...base, status: 'done', feedback: { durationMin: 52, distanceKm: 8.2, avgPace: '5:40 /km', rpe: 7, feel: 'good', comment: ' Gambe pesanti ', loggedAt: '' } })
    expect(f?.head).toBe("Completato · 52' · 8,2 km · 5:40 /km · RPE 7/10 · Bene"); expect(f?.comment).toBe('Gambe pesanti')
    expect(feedbackSummary({ ...base, status: 'skipped', feedback: null })?.head).toBe('Saltato')
  })
  it('un solo allenamento o una sola settimana danno PDF più corti del piano intero', async () => {
    const all = sessionsForPdf(db)
    const full = await pageCount(await buildPlanPdf(db))
    const week = await pageCount(await buildPlanPdf(db, { from: all[0].date, to: all[0].date }))
    const one = await pageCount(await buildPlanPdf(db, { sessionIds: [all[0].id], withFeedback: true }))
    expect(week).toBeLessThan(full); expect(one).toBe(1)
  })
  it('con feedback il PDF cambia (più contenuto) e si crea lo stesso', async () => {
    const a = await buildPlanPdf(sampleDb(1)); const b = await buildPlanPdf(sampleDb(1), { withFeedback: true })
    expect(b.size).toBeGreaterThan(a.size)
    if (process.env.PDF_DIR) { writeFileSync(process.env.PDF_DIR + '/piano-feedback.pdf', Buffer.from(await b.arrayBuffer())) }
  })
})

describe('registro presenze', () => {
  const db = sampleDb(1)
  it('componenti del gruppo più chi compare nelle presenze ma non è più in elenco', () => {
    const sessions = sessionsForPdf(db)
    const m = registerMembers(db, sessions)
    expect(m.slice(0, db.athlete.members!.length)).toEqual(db.athlete.members)
    const extra = { ...sessions[0], attendance: [...(sessions[0].attendance ?? []), 'Ex Componente'] }
    expect(registerMembers(db, [extra])).toContain('Ex Componente')
  })
  it('totali e percentuale solo sugli allenamenti con presenze registrate', () => {
    const base = sessionsForPdf(db)[0]
    const s = (att?: string[]) => ({ ...base, attendance: att })
    const tot = attendanceTotals(['A', 'B'], [s(['A']), s(['A', 'B']), s(undefined), s([])])
    expect(isRecorded(s([]))).toBe(false)
    expect(tot).toEqual([{ name: 'A', present: 2, recorded: 2, pct: 100 }, { name: 'B', present: 1, recorded: 2, pct: 50 }])
    expect(attendanceTotals(['A'], [s(undefined)])[0]).toEqual({ name: 'A', present: 0, recorded: 0, pct: 0 })
  })
  it('crea il PDF (A4 orizzontale) anche con molti componenti e molti allenamenti', async () => {
    const many = { ...db, athlete: { ...db.athlete, members: Array.from({ length: 40 }, (_, i) => `Componente con un nome molto molto lungo numero ${i + 1}`) } }
    const blob = await buildAttendancePdf(many)
    expect(Buffer.from(await blob.arrayBuffer()).subarray(0, 5).toString('latin1')).toBe('%PDF-')
    expect(await pageCount(blob)).toBeGreaterThanOrEqual(2)
    const normal = await buildAttendancePdf(db)
    expect(await pageCount(normal)).toBeGreaterThanOrEqual(1)
    if (process.env.PDF_DIR) { writeFileSync(process.env.PDF_DIR + '/presenze.pdf', Buffer.from(await normal.arrayBuffer())); writeFileSync(process.env.PDF_DIR + '/presenze-molti.pdf', Buffer.from(await blob.arrayBuffer())) }
  })
})
