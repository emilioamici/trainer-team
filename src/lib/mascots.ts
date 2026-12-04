import type { AthleteMascotId } from '../types'

/** Mascotte tra cui il coach sceglie, per ogni atleta (il file immagine è public/brand/mascot-<id>.webp e -bust.webp). */
export const ATHLETE_MASCOTS: AthleteMascotId[] = ['atleta', 'atleta-f']
export const DEFAULT_ATHLETE_MASCOT: AthleteMascotId = 'atleta'

/** Valore letto da un file: solo id noti, altrimenti nessuna scelta (= mascotte predefinita). */
export const parseMascot = (v: unknown): AthleteMascotId | undefined => (ATHLETE_MASCOTS as unknown[]).includes(v) ? (v as AthleteMascotId) : undefined
export const athleteMascotOf = (v: unknown): AthleteMascotId => parseMascot(v) ?? DEFAULT_ATHLETE_MASCOT
