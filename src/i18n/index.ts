import { useSyncExternalStore } from 'react'
import { en } from './en'

export type LangPref = 'auto' | 'it' | 'en'
const KEY = 'trainer:lang'
const listeners = new Set<() => void>()

const read = (): LangPref => {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'it' || v === 'en' ? v : 'auto'
  } catch {
    return 'auto'
  }
}
let pref: LangPref = read()

// «Lingua scelta»: la schermata iniziale chiede la lingua una volta sola. Chi sceglie «Auto» in Impostazioni l'ha comunque scelta.
const CHOSEN_KEY = 'trainer:lang_chosen'
const readChosen = (): boolean => { try { return localStorage.getItem(CHOSEN_KEY) === '1' } catch { return false } }
let chosen = readChosen()
export const isLangChosen = () => chosen || pref !== 'auto'
/** Lingua del dispositivo (italiano o, per tutte le altre, inglese). */
export const deviceLang = (navLang: string = typeof navigator !== 'undefined' ? navigator.language || 'it' : 'it'): 'it' | 'en' => (navLang.toLowerCase().startsWith('it') ? 'it' : 'en')

export const getLangPref = () => pref
export const setLangPref = (v: LangPref) => {
  pref = v
  chosen = true
  try {
    localStorage.setItem(CHOSEN_KEY, '1')
    if (v === 'auto') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, v)
  } catch { /* storage non disponibile */ }
  listeners.forEach((l) => l())
}
export const lang = (): 'it' | 'en' => {
  if (pref !== 'auto') return pref
  return deviceLang()
}
export const locale = () => (lang() === 'it' ? 'it-IT' : 'en-GB')
export const useLangPref = () =>
  useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb) } }, () => pref)

const fill = (s: string, vars?: Record<string, string | number>) =>
  vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s

/** Traduce un testo italiano (la chiave è il testo stesso). Se manca la voce inglese torna l'italiano. */
export const t = (it: string, vars?: Record<string, string | number>) => fill(lang() === 'en' ? en[it] ?? it : it, vars)
/** Marcatore per testi tradotti in un secondo momento (tabelle): restituisce la chiave e la rende visibile al test-guardia. */
export const T = (it: string) => it
/** Come t() ma per testi con <b>…</b>: restituisce i frammenti [testo, grassetto?]. */
export const tb = (it: string, vars?: Record<string, string | number>): { text: string; bold: boolean }[] =>
  t(it, vars)
    .split(/(<b>.*?<\/b>)/g)
    .filter(Boolean)
    .map((p) => (p.startsWith('<b>') ? { text: p.slice(3, -4), bold: true } : { text: p, bold: false }))
