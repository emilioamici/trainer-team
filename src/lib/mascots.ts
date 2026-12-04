import { T } from '../i18n'
import type { AthleteMascotId, SportId } from '../types'

/** Mascotte tra cui il coach sceglie, per ogni atleta (il file immagine è public/brand/mascot-<id>.webp e -bust.webp). */
export const ATHLETE_MASCOTS: AthleteMascotId[] = ['atleta', 'atleta-f']
export const DEFAULT_ATHLETE_MASCOT: AthleteMascotId = 'atleta'

/** Valore letto da un file: solo id noti, altrimenti nessuna scelta (= mascotte predefinita). */
export const parseMascot = (v: unknown): AthleteMascotId | undefined => (ATHLETE_MASCOTS as unknown[]).includes(v) ? (v as AthleteMascotId) : undefined
export const athleteMascotOf = (v: unknown): AthleteMascotId => parseMascot(v) ?? DEFAULT_ATHLETE_MASCOT

/** Sport tra cui il coach sceglie per ogni atleta; ognuno ha la mascotte ragazzo e ragazza (public/brand/mascot-<sport>[-f][-bust].webp). */
export const SPORTS: SportId[] = ['corsa', 'palestra', 'hyrox', 'spartan']
export const SPORT_LABEL: Record<SportId, string> = { corsa: T('Corsa'), palestra: T('Palestra'), hyrox: T('Hyrox'), spartan: T('Spartan') }
export const DEFAULT_SPORT: SportId = 'corsa'
export const parseSport = (v: unknown): SportId | undefined => (SPORTS as unknown[]).includes(v) ? (v as SportId) : undefined

/** File della mascotte (senza «mascot-» e senza «-bust»): dello sport se c'è, altrimenti quella di prima (tennista). */
export const mascotFileOf = (sport: unknown, gender: unknown): string => `${parseSport(sport) ?? 'atleta'}${athleteMascotOf(gender) === 'atleta-f' ? '-f' : ''}`
