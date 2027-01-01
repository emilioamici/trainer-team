import { t } from '../i18n'
import type { UserRole } from '../types'

export type TourTab = 'today' | 'plan' | 'strength' | 'team' | 'athletes'

export interface TourStep {
  id: string
  /** valore di data-tour dell'elemento da evidenziare; senza → suggerimento al centro */
  target?: string
  /** scheda da aprire prima di cercare l'elemento */
  tab?: TourTab
  /** se l'elemento non c'è (es. un solo piano → niente selettore) il passo si salta */
  optional?: boolean
  title: string
  body: string
  /** mostra le mascotte in cima al suggerimento (passo di benvenuto) */
  mascot?: boolean
  /** istruzioni a schede (es. iPhone / Android): l'utente passa dall'una all'altra, parte quella del suo dispositivo */
  tabs?: { id: Platform; label: string; steps: string[] }[]
  defaultTab?: Platform
}

export type Platform = 'ios' | 'android' | 'other'

/** Sistema del dispositivo dallo user agent (iPadOS 13+ si presenta come Macintosh con schermo touch). */
export const detectPlatform = (ua = typeof navigator === 'undefined' ? '' : navigator.userAgent, touchPoints = typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints): Platform =>
  /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && touchPoints > 1) ? 'ios' : /Android/i.test(ua) ? 'android' : 'other'

/** Vero se l'app è già aperta come PWA installata (schermata Home): in quel caso il passo di installazione non serve. */
export const isStandalone = (): boolean => {
  if (typeof window === 'undefined') return false
  try { return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true } catch { return false }
}

/** Come aggiungere l'app alla schermata Home, con istruzioni separate per iPhone/iPad (Safari) e Android (Chrome). */
export const installStep = (platform: Platform = detectPlatform()): TourStep => ({
  id: 'install',
  title: t('Aggiungi l’app alla schermata Home'),
  body: t('Si apre con un tocco, a schermo intero e anche senza connessione. Su iPhone serve anche per ricevere le notifiche.'),
  defaultTab: platform === 'android' ? 'android' : 'ios',
  tabs: [
    { id: 'ios', label: t('iPhone e iPad'), steps: [
      t('Apri questa pagina in Safari (da altri browser la voce potrebbe non comparire).'),
      t('Tocca Condividi, il quadrato con la freccia verso l’alto.'),
      t('Scorri e scegli «Aggiungi alla schermata Home».'),
      t('Tocca «Aggiungi»: l’icona di Training Plan compare nella Home.'),
    ] },
    { id: 'android', label: t('Android'), steps: [
      t('Apri questa pagina in Chrome.'),
      t('Tocca il menu ⋮ in alto a destra.'),
      t('Scegli «Installa app» (su alcuni telefoni «Aggiungi a schermata Home»).'),
      t('Conferma con «Installa»: l’icona di Training Plan compare nella Home.'),
    ] },
  ],
})

const KEY = 'trainer:walkthrough_done'
const mem = new Map<string, string>()
export const isWalkthroughDone = (): boolean => {
  try { return localStorage.getItem(KEY) === '1' } catch { return mem.get(KEY) === '1' }
}
export const markWalkthroughDone = () => { try { localStorage.setItem(KEY, '1') } catch { mem.set(KEY, '1') } }
export const resetWalkthrough = () => { try { localStorage.removeItem(KEY) } catch { mem.delete(KEY) } }

// Il vecchio tutorial iniziale non esiste più: chi l'aveva già completato non rivede il tour da solo.
const LEGACY_TUTORIAL_KEY = 'trainer:tutorial_completed'
const legacyTutorialDone = (): boolean => { try { return localStorage.getItem(LEGACY_TUTORIAL_KEY) === 'true' } catch { return false } }
/** Il tour parte da solo alla prima apertura (è la guida iniziale dell'app). */
export const shouldAutoStartTour = (opts: { legacyDone?: boolean } = {}): boolean => !isWalkthroughDone() && !(opts.legacyDone ?? legacyTutorialDone())

/** Passi del tour. Le stringhe si traducono al momento della chiamata, quindi seguono la lingua scelta. */
export const stepsFor = (_role: UserRole, opts: { standalone?: boolean; platform?: Platform } = {}): TourStep[] => {
  const install = (opts.standalone ?? isStandalone()) ? [] : [installStep(opts.platform)]
  return [
    { id: 'welcome', mascot: true, title: t('Benvenuto in Training Plan'), body: t('Con Training Plan segui il tuo programma di allenamento, sincronizzi con Google Sheets e tieni traccia di ogni sessione.') },
    { id: 'nav', target: 'nav', tab: 'today', title: t('Le sezioni dell’app'), body: t('Oggi mostra l’allenamento del giorno, Piano il calendario, Potenziamento le schede di palestra e Progressi le tue statistiche.') },
    { id: 'today', target: 'today-card', tab: 'today', title: t('L’allenamento di oggi'), body: t('Qui trovi i blocchi dell’allenamento, le note del coach e le indicazioni su carichi e recuperi.') },
    { id: 'feedback', target: 'today-feedback', tab: 'today', title: t('Completa e lascia il feedback'), body: t('Segna l’allenamento come completato, parziale o saltato, indica lo sforzo (RPE) e le sensazioni e scrivi un commento: si salva direttamente nel tuo Google Sheet.') },
    { id: 'week', target: 'today-week', tab: 'today', title: t('La tua settimana'), body: t('Un colpo d’occhio sui giorni con allenamenti. Toccane uno per aprirlo nel piano.') },
    { id: 'source', target: 'source-picker', tab: 'plan', optional: true, title: t('Più piani'), body: t('Passa tra il tuo Google Sheet collegato e la demo.') },
    { id: 'plan-view', target: 'plan-view', tab: 'plan', title: t('Settimana e mese'), body: t('Tocca il periodo per scegliere un’altra settimana o il mese, usa le frecce per scorrere e tocca un allenamento per vederne i dettagli.') },
    { id: 'progress', target: 'progress-stats', tab: 'team', title: t('I tuoi progressi'), body: t('Sessioni completate, ore, tasso di completamento e RPE medio, con grafici e storico.') },
    { id: 'sync', target: 'sync', tab: 'today', title: t('Sincronizzazione'), body: t('Mostra lo stato di Google Sheets. Toccalo per sincronizzare subito: avviene anche da sola ogni 2 minuti e funziona anche offline.') },
    { id: 'bell', target: 'notifications', tab: 'today', title: t('Notifiche'), body: t('Qui trovi gli avvisi sulle modifiche del tuo piano.') },
    ...install,
    { id: 'settings', target: 'settings', tab: 'today', title: t('Impostazioni'), body: t('Account Google, scelta del foglio Google Sheet, mascotte, Strava, tema e lingua. Da qui rivedi questo tour.') },
  ]
}

// ---------- posizionamento del suggerimento (funzione pura, testata) ----------
export interface Box { top: number; left: number; width: number; height: number }
export interface Placement { top: number; left: number; where: 'below' | 'above' | 'center' }

/** Sotto l'elemento se c'è spazio, altrimenti sopra; se nessuno dei due basta, al centro. Sempre dentro i margini dello schermo. */
export const placeTooltip = (target: Box | null, card: { w: number; h: number }, vp: { w: number; h: number }, opts: { gap?: number; margin?: number; bottomInset?: number } = {}): Placement => {
  const gap = opts.gap ?? 14, margin = opts.margin ?? 16, bottomInset = opts.bottomInset ?? 0
  const clampLeft = (x: number) => Math.min(Math.max(x, margin), Math.max(margin, vp.w - card.w - margin))
  const center: Placement = { top: Math.max(margin, (vp.h - card.h) / 2), left: clampLeft((vp.w - card.w) / 2), where: 'center' }
  if (!target) return center
  const left = clampLeft(target.left + target.width / 2 - card.w / 2)
  const below = target.top + target.height + gap
  if (below + card.h <= vp.h - margin - bottomInset) return { top: below, left, where: 'below' }
  const above = target.top - gap - card.h
  if (above >= margin) return { top: above, left, where: 'above' }
  return center
}
