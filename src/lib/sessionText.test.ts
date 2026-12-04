import { beforeAll, describe, expect, it } from 'vitest'
import { setLangPref } from '../i18n'
import { sessionText, whatsappUrl } from './sessionText'
import type { WorkoutBlock, WorkoutSession } from '../types'

beforeAll(() => setLangPref('it'))
const b = (o: Partial<WorkoutBlock>): WorkoutBlock => ({ id: 'b' + Math.random(), phase: 'main', title: 'x', ...o })
const session = (blocks: WorkoutBlock[], extra: Partial<WorkoutSession> = {}): WorkoutSession => ({
  id: 's1', date: '2026-03-02', title: 'Forza & Core', discipline: 'strength', blocks, coachNotes: '', createdBy: 'coach',
  planUpdatedAt: '', status: 'planned', feedback: null, logUpdatedAt: '', updatedAt: '', ...extra,
})

describe('testo dell’allenamento per WhatsApp', () => {
  it('titolo in grassetto, data e disciplina, fasi e blocchi con i parametri, firma', () => {
    const txt = sessionText(session([
      b({ phase: 'warmup', title: 'Mobilità', duration: "8'" }),
      b({ title: 'Back Squat', sets: '4', reps: '6', load: '45 kg', rest: "2'" }),
      b({ phase: 'cooldown', title: 'Stretching', notes: 'Con calma' }),
    ], { coachNotes: 'Profondità e controllo' }), 'Anna Rossi')
    const lines = txt.split('\n')
    expect(lines[0]).toBe('*Forza & Core*')
    expect(lines[1]).toMatch(/2 marzo/); expect(lines[1]).toMatch(/Forza & Carichi/)
    expect(lines[2]).toBe('Anna Rossi')
    expect(txt).toContain('*RISCALDAMENTO*\n• Mobilità — 8\'')
    expect(txt).toContain("• Back Squat — 4 × 6 · 45 kg · Rec 2'")
    expect(txt).toContain('   _Con calma_')
    expect(txt).toContain('_Note del coach:_ Profondità e controllo')
    expect(lines.at(-1)).toBe('— FM Coach · fm-coach.it')
  })
  it('i superset hanno le etichette A1, B1', () => {
    const txt = sessionText(session([b({ title: 'Squat', supersetId: 'ss' }), b({ title: 'Trazioni', supersetId: 'ss' })]))
    expect(txt).toContain('• A1 Squat'); expect(txt).toContain('• B1 Trazioni')
  })
  it('toglie i simboli che WhatsApp userebbe per la formattazione (* _ ~)', () => {
    const txt = sessionText(session([b({ title: 'Salti *alti* e_bassi' })], { title: '*Test*' }))
    expect(txt.split('\n')[0]).toBe('*Test*'); expect(txt).toContain('• Salti alti ebassi')
  })
  it('l’indirizzo di WhatsApp codifica il testo', () => {
    const u = whatsappUrl('Ciao & a presto\n*ok*')
    expect(u.startsWith('https://wa.me/?text=')).toBe(true)
    expect(decodeURIComponent(u.slice('https://wa.me/?text='.length))).toBe('Ciao & a presto\n*ok*')
  })
})
