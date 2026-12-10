import { writeFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { setLangPref } from '../i18n'
import { blankSession, newAthlete, newDb, upsertSession } from './db'
import { blockCells, blockLine, buildPlanPdf, feedbackSummary, groupByWeek, planPdfFileName, sanitizePdfText, sessionsForPdf } from './planPdf'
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
  it('una settimana per pagina (il testo si rimpicciolisce per starci)', async () => {
    const db = sampleDb(1)
    const blob = await buildPlanPdf(db, { now: new Date('2026-12-02T10:00:00'), coachName: 'Mario Rossi' })
    expect(await pageCount(blob)).toBe(groupByWeek(db.sessions).length)
  })
  it('colonne della tabella: serie × rip, target/carico, durata/recupero', () => {
    expect(blockCells(blk({ sets: '4', reps: '8', load: '12 kg', rest: "90''", equipment: 'Manubri' }))).toEqual({ sets: '4 × 8', target: '12 kg\nManubri', dur: "Rec 90''" })
    expect(blockCells(blk({ distance: '400 m', pace: '4:05 /km', duration: "20'" }))).toEqual({ sets: '', target: '400 m\n4:05 /km', dur: "20'" })
  })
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
