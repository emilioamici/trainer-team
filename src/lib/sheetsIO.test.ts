import { describe, expect, it } from 'vitest'
import type { WorkoutTemplate } from '../types'
import { buildSheetsPrompt, exportSheets, extractSheets, parseSheetsFile } from './sheetsIO'

const json = {
  sheets: [
    { name: 'Scheda 1', notes: 'Note', blocks: [{ phase: 'main', title: 'Squat', sets: '4', reps: '6', load: '70 kg' }, { phase: 'warmup', title: 'Mobilità' }] },
    { name: 'Vuota', blocks: [] },
    { blocks: [{ title: 'Senza nome' }] },
    'non-un-oggetto',
  ],
}

describe('sheetsIO', () => {
  it('importa le schede valide e salta le altre', () => {
    const r = parseSheetsFile(JSON.stringify(json))
    expect(r.sheets).toHaveLength(1)
    expect(r.skipped).toBe(3)
    const s = r.sheets[0]!
    expect(s.discipline).toBe('potenziamento')
    expect(s.name).toBe('Scheda 1')
    expect(s.coachNotes).toBe('Note')
    expect(s.blocks.map((b) => b.title)).toEqual(['Squat', 'Mobilità'])
  })
  it('accetta un array diretto e il testo dentro ```', () => {
    const r = parseSheetsFile('Ecco:\n```json\n' + JSON.stringify([{ title: 'A', blocks: [{ title: 'Panca' }] }]) + '\n```')
    expect(r.sheets.map((x) => x.name)).toEqual(['A'])
  })
  it('genera id nuovi a ogni import', () => {
    const a = parseSheetsFile(JSON.stringify(json)).sheets[0]!
    const b = parseSheetsFile(JSON.stringify(json)).sheets[0]!
    expect(a.id).not.toBe(b.id)
    expect(a.blocks[0]!.id).not.toBe(b.blocks[0]!.id)
  })
  it('errori chiari', () => {
    expect(() => parseSheetsFile('niente json')).toThrow()
    expect(() => parseSheetsFile('{"altro": 1}')).toThrow(/sheets/)
  })
  it('esporta e reimporta', () => {
    const tpl = parseSheetsFile(JSON.stringify(json)).sheets
    const other: WorkoutTemplate = { ...tpl[0]!, id: 'x', discipline: 'fondo_lento' }
    const out = exportSheets([...tpl, other])
    expect(out.sheets).toHaveLength(1)
    const back = parseSheetsFile(JSON.stringify(out))
    expect(back.sheets[0]!.blocks.map((b) => b.title)).toEqual(['Squat', 'Mobilità'])
    expect(back.sheets[0]!.blocks[0]!.load).toBe('70 kg')
  })
  it('il prompt esiste in entrambe le lingue', () => {
    expect(buildSheetsPrompt('it')).toContain('sheets')
    expect(buildSheetsPrompt('en')).toContain('sheets')
  })
  it('extractSheets legge solo l’array sheets di un piano e ignora le sessioni', () => {
    const plan = { format: 'trainer-team-plan', sessions: [{ date: '2026-03-02', title: 'Corsa', blocks: [{ title: 'x' }] }], sheets: json.sheets }
    expect(extractSheets(JSON.stringify(plan)).map((x) => x.name)).toEqual(['Scheda 1'])
    expect(extractSheets(JSON.stringify({ sessions: plan.sessions }))).toEqual([])
    expect(extractSheets(JSON.stringify(plan.sessions))).toEqual([])
    expect(extractSheets('rotto')).toEqual([])
  })
})
