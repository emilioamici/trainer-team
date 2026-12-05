import { describe, expect, it } from 'vitest'
import { blankSession } from './db'
import { fitCrc, fitFilesFor, parseDistanceM, parseDurationS, parsePaceSKm } from './fit'
import type { WorkoutBlock, WorkoutSession } from '../types'

const L = { fondo: 'Fondo', warmup: 'Warm up', main: 'Main set', cooldown: 'Cool down' }
const blk = (o: Partial<WorkoutBlock>): WorkoutBlock => ({ id: Math.random().toString(36), phase: 'main', title: 'x', ...o })
const sess = (o: Partial<WorkoutSession>): WorkoutSession => ({ ...blankSession('2026-03-02', 'coach'), title: 'Ripetute del martedì', ...o })

/** lettore minimo: restituisce i messaggi dati (numero globale + byte dei campi) e verifica intestazione e CRC */
const decode = (b: Uint8Array) => {
  expect(b[0]).toBe(14); expect(String.fromCharCode(...b.subarray(8, 12))).toBe('.FIT')
  const dv = new DataView(b.buffer, b.byteOffset)
  const size = dv.getUint32(4, true); expect(b.length).toBe(14 + size + 2)
  expect(fitCrc(b.subarray(0, 12))).toBe(dv.getUint16(12, true))
  expect(fitCrc(b.subarray(0, 14 + size))).toBe(dv.getUint16(14 + size, true))
  const defs = new Map<number, { global: number; fields: [number, number][] }>(); const msgs: { global: number; f: Record<number, number> }[] = []
  let p = 14
  while (p < 14 + size) {
    const h = b[p++]; const local = h & 0x0f
    if (h & 0x40) { p += 2; const global = dv.getUint16(p, true); p += 2; const n = b[p++]; const fields: [number, number][] = []; for (let i = 0; i < n; i++) { fields.push([b[p], b[p + 1]]); p += 3 } defs.set(local, { global, fields }) }
    else { const d = defs.get(local)!; const f: Record<number, number> = {}; for (const [num, sz] of d.fields) { f[num] = sz === 1 ? b[p] : sz === 2 ? dv.getUint16(p, true) : sz === 4 ? dv.getUint32(p, true) : NaN; p += sz } msgs.push({ global: d.global, f }) }
  }
  return msgs
}

describe('testi liberi del coach', () => {
  it('distanze, durate e passi', () => {
    expect(parseDistanceM('800 m')).toBe(800); expect(parseDistanceM('1,5 km')).toBe(1500); expect(parseDistanceM('12km')).toBe(12000); expect(parseDistanceM('veloce')).toBeUndefined()
    expect(parseDurationS("15'")).toBe(900); expect(parseDurationS('15 min')).toBe(900); expect(parseDurationS("90''")).toBe(90); expect(parseDurationS("2' trotando")).toBe(120); expect(parseDurationS('1:30')).toBe(90); expect(parseDurationS('1h')).toBe(3600)
    expect(parsePaceSKm('4:20 /km')).toBe(260); expect(parsePaceSKm('5:30')).toBe(330); expect(parsePaceSKm('Z2')).toBeUndefined()
  })
})

describe('file .fit', () => {
  it('fondo: un solo file con distanza e passo', () => {
    const files = fitFilesFor(sess({ discipline: 'fondo_lento', target: { distance: '12 km', pace: '5:30 /km' } }), L)
    expect(files).toHaveLength(1); expect(files[0].fileName).toBe('ripetute-del-martedi-fondo.fit')
    const m = decode(files[0].bytes)
    expect(m.filter((x) => x.global === 0)[0].f[0]).toBe(5) // file_id: tipo workout
    expect(m.find((x) => x.global === 26)!.f[4]).toBe(1) // sport: corsa
    const st = m.filter((x) => x.global === 27); expect(st).toHaveLength(1)
    expect(st[0].f[1]).toBe(1); expect(st[0].f[2]).toBe(1200000) // distanza in cm
    expect(st[0].f[5]).toBe(Math.round(1e6 / 335)); expect(st[0].f[6]).toBe(Math.round(1e6 / 325)) // passo ±5 s/km in mm/s
  })
  it('fondo senza obiettivo: nessun file', () => {
    expect(fitFilesFor(sess({ discipline: 'fondo_veloce' }), L)).toHaveLength(0)
    expect(fitFilesFor(sess({ discipline: 'potenziamento' }), L)).toHaveLength(0)
  })
  it('intervalli: un file per Warm up, Main set, Cool down', () => {
    const s = sess({ discipline: 'corsa_intervalli', blocks: [
      blk({ phase: 'warmup', title: 'Lento', duration: "15'", pace: '6:00 /km' }),
      blk({ phase: 'main', title: 'Ripetute', sets: '6', distance: '800 m', pace: '4:20 /km', rest: "2' trotando" }),
      blk({ phase: 'main', title: 'Finale', distance: '400 m' }),
      blk({ phase: 'cooldown', title: 'Defaticamento', duration: "10'" }),
    ] })
    const files = fitFilesFor(s, L)
    expect(files.map((f) => f.fileName)).toEqual(['ripetute-del-martedi-warm-up.fit', 'ripetute-del-martedi-main-set.fit', 'ripetute-del-martedi-cool-down.fit'])
    const w = decode(files[0].bytes).filter((x) => x.global === 27); expect(w).toHaveLength(1); expect(w[0].f[1]).toBe(0); expect(w[0].f[2]).toBe(900000); expect(w[0].f[7]).toBe(2)
    const main = decode(files[1].bytes).filter((x) => x.global === 27)
    // ripetuta, recupero, «ripeti 6 volte dal passo 0», poi lo step finale
    expect(main).toHaveLength(4)
    expect(main[1].f[7]).toBe(4); expect(main[1].f[2]).toBe(120000)
    expect(main[2].f[1]).toBe(6); expect(main[2].f[2]).toBe(0); expect(main[2].f[4]).toBe(6)
    expect(main[3].f[2]).toBe(40000); expect(main[3].f[3]).toBe(2) // nessun passo: target libero
    expect(decode(files[2].bytes).filter((x) => x.global === 27)[0].f[7]).toBe(3)
  })
  it('solo le fasi presenti', () => {
    expect(fitFilesFor(sess({ discipline: 'corsa_intervalli', blocks: [blk({ distance: '1 km' })] }), L).map((f) => f.label)).toEqual(['Main set'])
  })
})
