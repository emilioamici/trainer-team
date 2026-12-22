/**
 * Quando applicare da sola una nuova versione dell'app (service worker in attesa), senza il tasto «Aggiorna».
 * Due momenti sicuri:
 *  - all'apertura: l'app è appena partita (o è tornata in primo piano) e l'utente non ha ancora toccato nulla;
 *  - in background: l'app è nascosta (altra app, schermo spento), quindi il ricaricamento non si vede.
 * Mai mentre l'utente è a metà di qualcosa: un foglio aperto (sheet, timer, tour, accesso…) o un testo scritto e non salvato.
 */

/** Finestra «apertura»: dopo l'avvio o il ritorno in primo piano, se non ci sono stati tocchi, è ancora un'apertura. */
export const OPENING_WINDOW_MS = 15_000

export type UpdateMoment = {
  /** c'è una versione nuova pronta (service worker in attesa) */
  waiting: boolean
  /** l'app non è visibile (document.visibilityState === 'hidden') */
  hidden: boolean
  /** ms dall'avvio o dall'ultimo ritorno in primo piano */
  sinceOpen: number
  /** l'utente ha toccato/scritto qualcosa dopo l'apertura */
  interacted: boolean
  /** un foglio aperto o una bozza di testo (vedi isBusy) */
  busy: boolean
}

export const shouldApplyUpdate = (m: UpdateMoment): boolean => {
  if (!m.waiting || m.busy) return false
  if (m.hidden) return true
  return !m.interacted && m.sinceOpen <= OPENING_WINDOW_MS
}

type FieldLike = { value?: string; readOnly?: boolean; disabled?: boolean; type?: string; isContentEditable?: boolean; tagName?: string }
type DocLike = {
  querySelector: (sel: string) => unknown
  querySelectorAll: (sel: string) => ArrayLike<FieldLike>
  activeElement: FieldLike | null
}

const TEXT_TYPES = new Set(['', 'text', 'search', 'email', 'url', 'tel', 'number', 'password'])
const isTextField = (el: FieldLike) => {
  const tag = (el.tagName || '').toUpperCase()
  return tag === 'TEXTAREA' || (tag === 'INPUT' && TEXT_TYPES.has((el.type || '').toLowerCase()))
}

/**
 * L'utente è a metà di qualcosa? Tutti i fogli dell'app (Sheet, timer, tour, lingua, accesso) hanno role="dialog".
 * Una bozza di testo è un campo di testo modificabile non vuoto, o un campo che ha il cursore.
 */
export const isBusy = (doc: DocLike): boolean => {
  if (doc.querySelector('[role="dialog"], [role="alertdialog"], [aria-modal="true"]')) return true
  const a = doc.activeElement
  if (a && (a.isContentEditable || isTextField(a))) return true
  const fields = doc.querySelectorAll('textarea, input')
  for (let i = 0; i < fields.length; i++) {
    const f = fields[i]
    if (isTextField(f) && !f.readOnly && !f.disabled && (f.value ?? '').trim() !== '') return true
  }
  return false
}
