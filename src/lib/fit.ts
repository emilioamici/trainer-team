import type { WorkoutBlock, WorkoutSession } from '../types'
import { isFondo } from './disciplines'

/**
 * File di allenamento .fit (Garmin FIT, tipo «workout») per gli step di corsa: si caricano sull'orologio (Garmin Connect,
 * Coros, Suunto…) o si copiano nella cartella NewFiles/Workouts. Nessuna dipendenza: il formato è scritto a mano
 * (messaggi file_id, workout, workout_step) con il CRC16 previsto dal protocollo.
 */

// ---------- lettura dei testi liberi del coach ----------
const num = (s: string) => parseFloat(s.replace(',', '.'))
/** «800 m», «1,5 km», «12km» → metri. Senza unità non si indovina. */
export const parseDistanceM = (s?: string): number | undefined => {
  const m = s?.toLowerCase().match(/(\d+(?:[.,]\d+)?)\s*(km|k\b|m\b|mt|metri)/)
  if (!m) return undefined
  const v = num(m[1]) * (m[2] === 'km' || m[2] === 'k' ? 1000 : 1)
  return v > 0 ? Math.round(v) : undefined
}
/** «15'», «15 min», «90''», «30 s», «1h», «1:30:00», «45:00» → secondi. */
export const parseDurationS = (s?: string): number | undefined => {
  if (!s) return undefined
  const x = s.toLowerCase().trim()
  const clock = x.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/)
  if (clock) return clock[3] ? +clock[1] * 3600 + +clock[2] * 60 + +clock[3] : +clock[1] * 60 + +clock[2]
  const sec = x.match(/(\d+(?:[.,]\d+)?)\s*(?:''|"|”|″|sec|s\b)/)
  const min = x.match(/(\d+(?:[.,]\d+)?)\s*(?:'(?!')|’|′|min|m'|\bm\b(?!\w))/)
  const h = x.match(/(\d+(?:[.,]\d+)?)\s*(?:h|ore|ora)\b/)
  const tot = (h ? num(h[1]) * 3600 : 0) + (min ? num(min[1]) * 60 : 0) + (sec ? num(sec[1]) : 0)
  return tot > 0 ? Math.round(tot) : undefined
}
/** «4:20 /km», «4'20"/km», «5:30» → secondi al km. */
export const parsePaceSKm = (s?: string): number | undefined => {
  const m = s?.match(/(\d{1,2})\s*[:'’′.]\s*(\d{2})/)
  if (!m) return undefined
  const v = +m[1] * 60 + +m[2]
  return v >= 90 && v <= 1200 ? v : undefined
}

// ---------- passi ----------
export interface FitStep {
  name: string
  intensity: 'active' | 'rest' | 'warmup' | 'cooldown' | 'recovery' | 'interval'
  distanceM?: number
  timeS?: number
  paceSKm?: number
}
interface Item { step: FitStep; repeat?: never }
type Entry = Item | { repeatFrom: number; times: number }

const INTENSITY = { active: 0, rest: 1, warmup: 2, cooldown: 3, recovery: 4, interval: 5 } as const

const stepOf = (b: Pick<WorkoutBlock, 'title' | 'distance' | 'duration' | 'pace'>, intensity: FitStep['intensity'], fallbackName: string): FitStep => ({
  name: b.title?.trim() || fallbackName, intensity,
  distanceM: parseDistanceM(b.distance), timeS: parseDurationS(b.duration), paceSKm: parsePaceSKm(b.pace),
})

/** Recupero tra le ripetute: «2' trotando», «90''», «200 m» → distanza o tempo. */
const restStep = (rest: string): FitStep => ({ name: 'Recupero', intensity: 'recovery', distanceM: parseDistanceM(rest), timeS: parseDistanceM(rest) ? undefined : parseDurationS(rest) })

const entriesForBlocks = (blocks: WorkoutBlock[], intensity: FitStep['intensity'], fallbackName: string): Entry[] => {
  const out: Entry[] = []
  for (const b of blocks) {
    const n = Math.max(1, Math.min(99, parseInt(b.sets ?? '', 10) || 1))
    const first = out.length
    out.push({ step: stepOf(b, intensity, fallbackName) })
    if (n > 1 && b.rest && (parseDistanceM(b.rest) || parseDurationS(b.rest))) out.push({ step: restStep(b.rest) })
    if (n > 1) out.push({ repeatFrom: first, times: n })
  }
  return out
}

export interface FitFile { label: string; /** fase di una corsa a intervalli (assente per i fondi) */ phase?: WorkoutBlock['phase']; fileName: string; bytes: Uint8Array }

const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'allenamento'

/** Cosa si può scaricare per una sessione: fondi → un file; corsa a intervalli → un file per Warm up, Main set, Cool down. */
export const fitFilesFor = (s: WorkoutSession, labels: { fondo: string; warmup: string; main: string; cooldown: string }): FitFile[] => {
  const base = slug(s.title)
  const mk = (label: string, suffix: string, name: string, entries: Entry[], phase?: WorkoutBlock['phase']): FitFile => ({ label, ...(phase ? { phase } : {}), fileName: `${base}-${suffix}.fit`, bytes: buildWorkoutFit(name, entries) })
  if (isFondo(s.discipline)) {
    const t = s.target
    if (!t || !(parseDistanceM(t.distance) || parseDurationS(t.duration) || parsePaceSKm(t.pace))) return []
    return [mk(labels.fondo, 'fondo', s.title, [{ step: stepOf({ title: s.title, distance: t.distance, duration: t.duration, pace: t.pace }, 'active', s.title) }])]
  }
  if (s.discipline !== 'corsa_intervalli') return []
  const phases = [
    { ph: 'warmup' as const, label: labels.warmup, sfx: 'warm-up', intensity: 'warmup' as const },
    { ph: 'main' as const, label: labels.main, sfx: 'main-set', intensity: 'interval' as const },
    { ph: 'cooldown' as const, label: labels.cooldown, sfx: 'cool-down', intensity: 'cooldown' as const },
  ]
  return phases.flatMap(({ ph, label, sfx, intensity }) => {
    const blocks = s.blocks.filter((b) => b.phase === ph)
    return blocks.length ? [mk(label, sfx, `${s.title} · ${label}`, entriesForBlocks(blocks, intensity, label), ph)] : []
  })
}

// ---------- codifica FIT ----------
const CRC_T = [0x0000, 0xcc01, 0xd801, 0x1400, 0xf001, 0x3c00, 0x2800, 0xe401, 0xa001, 0x6c00, 0x7800, 0xb401, 0x5000, 0x9c01, 0x8801, 0x4400]
export const fitCrc = (bytes: Uint8Array, crc = 0): number => {
  for (const b of bytes) {
    let tmp = CRC_T[crc & 0xf]; crc = (crc >> 4) & 0x0fff; crc = crc ^ tmp ^ CRC_T[b & 0xf]
    tmp = CRC_T[crc & 0xf]; crc = (crc >> 4) & 0x0fff; crc = crc ^ tmp ^ CRC_T[(b >> 4) & 0xf]
  }
  return crc
}

class Buf {
  a: number[] = []
  u8(v: number) { this.a.push(v & 0xff) }
  u16(v: number) { this.u8(v); this.u8(v >> 8) }
  u32(v: number) { this.u16(v & 0xffff); this.u16(Math.floor(v / 65536) & 0xffff) }
  str(s: string, size: number) {
    let b = [...new TextEncoder().encode(s)].slice(0, size - 1)
    while (b.length && (b[b.length - 1] & 0xc0) === 0x80) b = b.slice(0, -1) // non spezza un carattere a metà
    if (b.length && b[b.length - 1] >= 0xc0) b = b.slice(0, -1)
    for (let i = 0; i < size; i++) this.u8(b[i] ?? 0)
  }
}

// tipi base FIT
const ENUM = 0x00, U16 = 0x84, U32 = 0x86, STR = 0x07, U32Z = 0x8c
const def = (b: Buf, local: number, global: number, fields: [number, number, number][]) => {
  b.u8(0x40 | local); b.u8(0); b.u8(0); b.u16(global); b.u8(fields.length)
  for (const [n, size, type] of fields) { b.u8(n); b.u8(size); b.u8(type) }
}
const NAME = 32
const FIT_EPOCH_OFFSET = 631065600 // 1989-12-31 in secondi Unix

export const buildWorkoutFit = (name: string, entries: Entry[], now = Date.now()): Uint8Array => {
  const d = new Buf()
  // file_id
  def(d, 0, 0, [[0, 1, ENUM], [1, 2, U16], [2, 2, U16], [3, 4, U32Z], [4, 4, U32]])
  d.u8(0); d.u8(5); d.u16(255); d.u16(0); d.u32(1); d.u32(Math.max(0, Math.floor(now / 1000) - FIT_EPOCH_OFFSET))
  // workout
  const steps = entries.length
  def(d, 1, 26, [[4, 1, ENUM], [6, 2, U16], [8, NAME, STR]])
  d.u8(1); d.u8(1) /* running */; d.u16(steps); d.str(name, NAME)
  // workout_step
  def(d, 2, 27, [[254, 2, U16], [0, NAME, STR], [1, 1, ENUM], [2, 4, U32], [3, 1, ENUM], [4, 4, U32], [5, 4, U32], [6, 4, U32], [7, 1, ENUM]])
  entries.forEach((e, i) => {
    d.u8(2); d.u16(i)
    if ('repeatFrom' in e) {
      d.str('', NAME); d.u8(6) /* repeat_until_steps_cmplt */; d.u32(e.repeatFrom); d.u8(2) /* open */; d.u32(e.times); d.u32(0); d.u32(0); d.u8(INTENSITY.active)
      return
    }
    const s = e.step
    d.str(s.name, NAME)
    if (s.distanceM) { d.u8(1); d.u32(s.distanceM * 100) } // distance, in cm
    else if (s.timeS) { d.u8(0); d.u32(s.timeS * 1000) } // time, in ms
    else { d.u8(5); d.u32(0) } // open
    if (s.paceSKm) {
      const lo = Math.round(1000000 / (s.paceSKm + 5)), hi = Math.round(1000000 / Math.max(60, s.paceSKm - 5)) // ±5 s/km, in mm/s
      d.u8(0); d.u32(0); d.u32(lo); d.u32(hi) // speed, intervallo personalizzato
    } else { d.u8(2); d.u32(0); d.u32(0); d.u32(0) } // open
    d.u8(INTENSITY[s.intensity])
  })
  const data = new Uint8Array(d.a)
  const h = new Buf()
  h.u8(14); h.u8(0x20); h.u16(2132); h.u32(data.length); for (const c of '.FIT') h.u8(c.charCodeAt(0))
  const head = new Uint8Array(h.a); h.u16(fitCrc(head))
  const out = new Uint8Array(14 + data.length + 2)
  out.set(new Uint8Array(h.a)); out.set(data, 14)
  const crc = fitCrc(out.subarray(0, 14 + data.length))
  out[14 + data.length] = crc & 0xff; out[15 + data.length] = crc >> 8
  return out
}
