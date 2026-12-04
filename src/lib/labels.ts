import { t } from '../i18n'

/** Fino alla 1.0.11 il testo predefinito dell'obiettivo di un atleta era l'etichetta inglese «Individual Athlete», salvata nei dati. */
const LEGACY_FOCUS = 'Individual Athlete'

/** Obiettivo da mostrare: il vecchio testo inglese salvato nei dati diventa «Atleta individuale» (e segue la lingua). */
export const focusText = (focus: string): string => (focus.trim() === LEGACY_FOCUS ? t('Atleta individuale') : focus)
