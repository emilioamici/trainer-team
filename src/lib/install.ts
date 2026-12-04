import { useSyncExternalStore } from 'react'
import { detectPlatform, isStandalone, type Platform } from './walkthrough'

/**
 * Installazione dell'app (PWA). Su Android/Chrome il browser manda «beforeinstallprompt»: lo teniamo da parte per mostrarlo quando
 * l'utente tocca «Installa». Su iPhone/iPad non esiste: si danno le istruzioni (Condividi → Aggiungi alla schermata Home).
 */
type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

let deferred: PromptEvent | null = null
let version = 0
const listeners = new Set<() => void>()
const emit = () => { version++; listeners.forEach((l) => l()) }

/** Da chiamare subito all'avvio (main.tsx): l'evento arriva presto e, se lo si perde, non torna. */
export const initInstallCapture = () => {
  if (typeof window === 'undefined') return
  window.addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); deferred = ev as PromptEvent; emit() })
  window.addEventListener('appinstalled', () => { deferred = null; emit() })
}

export const canPromptInstall = () => deferred !== null

/** Mostra la finestra di installazione del browser. */
export const promptInstall = async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
  const ev = deferred
  if (!ev) return 'unavailable'
  try {
    await ev.prompt()
    const { outcome } = await ev.userChoice
    deferred = null; emit()
    return outcome
  } catch { return 'unavailable' }
}

export interface InstallState { standalone: boolean; platform: Platform; canPrompt: boolean; /** ha senso proporre l'installazione */ offer: boolean }
export const installState = (): InstallState => {
  const standalone = isStandalone(), platform = detectPlatform(), canPrompt = canPromptInstall()
  return { standalone, platform, canPrompt, offer: !standalone && (platform !== 'other' || canPrompt) }
}
export const useInstallState = (): InstallState => {
  useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb) } }, () => version)
  return installState()
}

// ---- invito discreto in «Oggi»: dalla seconda apertura, finché non lo si chiude ----
const VISITS = 'trainer:visits', DISMISSED = 'trainer:install_dismissed'
const read = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const write = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* storage non disponibile */ } }
/** Conta le aperture dell'app (una volta per avvio). */
export const countVisit = (): number => { const n = (parseInt(read(VISITS) ?? '0', 10) || 0) + 1; write(VISITS, String(n)); return n }
export const installBannerDismissed = () => read(DISMISSED) === '1'
export const dismissInstallBanner = () => write(DISMISSED, '1')
/** Va mostrato l'invito? (puro, testato) */
export const shouldShowInstallBanner = (o: { offer: boolean; visits: number; dismissed: boolean; calm: boolean }) => o.offer && o.calm && !o.dismissed && o.visits >= 2
