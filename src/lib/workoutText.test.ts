import { describe, expect, it } from 'vitest'
import { parseRows, parseWorkoutText } from './workoutText'

describe('parseWorkoutText — la notazione del coach', () => {
  it("4 km fondo + 6x1000 @3'45'' rec 2' + 2 km scarico", () => {
    const w = parseWorkoutText("4 km fondo + 6x1000 @3'45'' rec 2' + 2 km scarico")
    expect(w.discipline).toBe('run_quality')
    expect(w.title).toBe('Ripetute 6×1000 m')
    expect(w.blocks.map((b) => [b.phase, b.title])).toEqual([['warmup', 'Fondo'], ['main', 'Ripetute'], ['cooldown', 'Scarico']])
    expect(w.blocks[1]).toMatchObject({ sets: '6', distance: '1000 m', pace: "3'45''", rest: "2'" })
    expect(w.blocks[0].distance).toBe('4 km')
  })
  it('rep composte e allunghi', () => {
    const w = parseWorkoutText("3km fondo + 8x(300 @3'55'' + 200 @5'15'') + 2km fondo")
    expect(w.blocks).toHaveLength(3)
    expect(w.blocks[1]).toMatchObject({ title: 'Ripetute', sets: '8', pace: "3'55''" })
    expect(w.blocks[1].notes).toContain('200')
    const a = parseWorkoutText('4 km fondo + 5x(100 forte 100 piano)')
    expect(a.blocks[1]).toMatchObject({ title: 'Allunghi', sets: '5' })
  })
  it('recupero con «/» e «con … rec»', () => {
    expect(parseWorkoutText("4 km fondo + 15x300 @3'30'' con 1' rec + 3 km fondo").blocks[1].rest).toBe("1'")
    expect(parseWorkoutText("4 km fondo + 10x500 /1'30'' @3'40''/50'' + 2 km scarico").blocks[1]).toMatchObject({ sets: '10', distance: '500 m', rest: "1'30''", pace: "3'40''/50''" })
  })
  it('fondo singolo con ritmo e note', () => {
    const w = parseWorkoutText("10 km fondo @4'30''/40''")
    expect(w.discipline).toBe('run_long')
    expect(w.blocks).toHaveLength(1)
    expect(w.blocks[0]).toMatchObject({ phase: 'main', title: 'Fondo', distance: '10 km', pace: "4'30''/40''" })
    expect(w.title).toBe('Fondo 10 km')
    const p = parseWorkoutText('12 km fondo (ogni 3 km facili 1 km progressivo)')
    expect(p.blocks[0].notes).toContain('progressivo')
    expect(p.discipline).toBe('run_quality')
  })
  it('bici, Hyrox, palestra, riposo', () => {
    expect(parseWorkoutText("60' bike 75-85 rpm")).toMatchObject({ discipline: 'ergo', blocks: [{ duration: "60'", title: 'Bike', notes: '75-85 rpm' }] })
    expect(parseWorkoutText('Hyrox (seduta più pesante)')).toMatchObject({ discipline: 'hyrox', title: 'Hyrox' })
    expect(parseWorkoutText('Crossfit').discipline).toBe('strength')
    expect(parseWorkoutText('Potenziamento / Crossfit').discipline).toBe('strength')
    expect(parseWorkoutText('Riposo')).toMatchObject({ rest: true, blocks: [] })
    expect(parseWorkoutText('  ').blocks).toEqual([])
  })
  it('apostrofi tipografici e decimali con la virgola', () => {
    const w = parseWorkoutText('2,5 km fondo + 4x1000 @4’15” rec 2’')
    expect(w.blocks[0].distance).toBe('2,5 km')
    expect(w.blocks[1].pace).toBe('4\'15"')
  })
})

describe('gare', () => {
  it('«Nome (10km)» è una gara; le altre righe no', () => {
    expect(parseWorkoutText('Strafoligno (10km)')).toMatchObject({ title: 'Strafoligno', race: { distanceKm: 10 }, blocks: [] })
    expect(parseWorkoutText('Mezza Maratona di Foligno (21,1km)').race).toEqual({ distanceKm: 21.1 })
    expect(parseWorkoutText('Capanne (5km)').race).toEqual({ distanceKm: 5 })
    expect(parseWorkoutText('Hyrox (seduta più pesante)').race).toBeUndefined()
    expect(parseWorkoutText('12 km fondo (ogni 3 km facili 1 km progressivo)').race).toBeUndefined()
    expect(parseWorkoutText('4 km fondo + 6x1000 @3\'45\'\'').race).toBeUndefined()
  })
})

describe('parseRows', () => {
  it('formati di data diversi', () => {
    const rows = parseRows("19/01\t10 km fondo\n20/01/2026;Riposo\n2026-01-21 Hyrox\n22 gen  8 km scarico\nriga senza data\n", 2026)
    expect(rows).toEqual([
      { date: '2026-01-19', text: '10 km fondo' },
      { date: '2026-01-20', text: 'Riposo' },
      { date: '2026-01-21', text: 'Hyrox' },
      { date: '2026-01-22', text: '8 km scarico' },
    ])
  })
})
