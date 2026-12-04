/**
 * Dedica di Natale: compare UNA volta, prima dell'accesso, solo a chi apre l'app dal QR speciale del libretto
 * (https://fm-coach.it/?regalo). Per chi apre l'indirizzo normale non esiste. I testi si cambiano qui.
 */
export const GIFT = {
  to: 'Francesco',
  from: 'Emilio',
  title: { it: 'Buon Natale, Francesco!', en: 'Merry Christmas, Francesco!' },
  message: {
    it: 'Questa app l’ho costruita pensando a te e a tutto il lavoro che fai ogni giorno con i tuoi atleti. Spero ti accompagni in campo e in palestra, a ogni allenamento.',
    en: 'I built this app thinking of you and of all the work you do every day with your athletes. I hope it goes with you on the court and in the gym, at every session.',
  },
  button: { it: 'Scopri l’app', en: 'Discover the app' },
}

const PENDING = 'trainer:gift_pending', SEEN = 'trainer:gift_seen'
const read = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }

/**
 * Se l'indirizzo ha «?regalo», ricorda che la dedica è da mostrare (resta valido anche dopo la scelta della lingua, che viene prima)
 * e toglie il parametro dall'indirizzo. Se la dedica è già stata vista non fa nulla.
 */
export const captureGiftFromUrl = (): void => {
  try {
    const u = new URL(location.href)
    if (!u.searchParams.has('regalo')) return
    if (read(SEEN) !== '1') localStorage.setItem(PENDING, '1')
    u.searchParams.delete('regalo')
    history.replaceState(null, '', u.pathname + u.search + u.hash)
  } catch { /* storage o indirizzo non disponibili */ }
}
export const giftPending = (): boolean => read(PENDING) === '1' && read(SEEN) !== '1'
export const markGiftSeen = (): void => { try { localStorage.setItem(SEEN, '1'); localStorage.removeItem(PENDING) } catch { /* ignora */ } }
