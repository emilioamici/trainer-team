import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { newAthlete, parseDb, newDb } from './db'
import { mascotFileOf, parseSport, SPORTS } from './mascots'

describe('sport e mascotte', () => {
  it('file della mascotte: sport + ragazzo/ragazza; senza sport resta quella di prima', () => {
    expect(mascotFileOf('corsa', 'atleta')).toBe('corsa')
    expect(mascotFileOf('hyrox', 'atleta-f')).toBe('hyrox-f')
    expect(mascotFileOf(undefined, 'atleta-f')).toBe('atleta-f')
    expect(mascotFileOf('calcio', undefined)).toBe('atleta') // sport sconosciuto
  })
  it('ogni sport ha le immagini intere, a mezzobusto e il viso (miniatura), ragazzo e ragazza', () => {
    for (const s of SPORTS) for (const f of ['', '-f']) for (const k of ['', '-bust', '-face']) expect(existsSync(`public/brand/mascot-${s}${f}${k}.webp`)).toBe(true)
  })
  it('lo sport si salva e si rilegge; i valori sconosciuti sono scartati', () => {
    const a = newAthlete('Sara', '', null, null, 'individual', [], '', undefined, undefined, undefined, 'atleta-f', 'spartan')
    expect(a.sport).toBe('spartan')
    const back = parseDb(JSON.parse(JSON.stringify(newDb(a, 'x'))))!
    expect(back.athlete).toMatchObject({ sport: 'spartan', mascot: 'atleta-f' })
    expect(parseSport('nuoto')).toBeUndefined()
    expect(newAthlete('X', '', null, null, 'individual', [], '', undefined, undefined, undefined, undefined, 'nuoto' as never).sport).toBeUndefined()
  })
})
