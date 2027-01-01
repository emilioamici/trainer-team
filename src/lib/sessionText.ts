import { t } from '../i18n'
import type { WorkoutSession } from '../types'
import { fmtLong } from './dates'
import { DISCIPLINES, PHASE_ORDER, printBlocks, phaseNames } from './disciplines'
import { blockLine } from './planPdf'
import { groupBlocks } from './timer'

// WhatsApp formatta *grassetto* e _corsivo_: togliamo quei simboli dai testi dell'utente perché non rompano la formattazione.
const esc = (s: string) => s.replace(/[*_~`]/g, '').trim()

/** L'allenamento come messaggio ben formattato (WhatsApp, Telegram, SMS, email). */
export const sessionText = (s: WorkoutSession, planName?: string): string => {
  const out: string[] = []
  out.push(`*${esc(s.title) || t('Senza titolo')}*`)
  out.push(`${fmtLong(s.date)} · ${t((DISCIPLINES[s.discipline] ?? DISCIPLINES.potenziamento).label)}`)
  if (planName) out.push(esc(planName))
  for (const ph of PHASE_ORDER) {
    const list = printBlocks(s).filter((b) => b.phase === ph)
    if (!list.length) continue
    out.push('', `*${t(phaseNames(s.discipline)[ph]).toUpperCase()}*`)
    for (const g of groupBlocks(list)) {
      g.forEach((b, i) => {
        const tag = g.length > 1 ? `${String.fromCharCode(65 + (i % 26))}1 ` : ''
        const params = blockLine(b)
        out.push(`• ${tag}${esc(b.title) || t('Senza titolo')}${params ? ` — ${params}` : ''}`)
        if (b.notes) out.push(`   _${esc(b.notes).replace(/\s*\n\s*/g, ' ')}_`)
      })
    }
  }
  if (s.coachNotes.trim()) out.push('', `_${t('Note del coach')}:_ ${esc(s.coachNotes).replace(/\s*\n\s*/g, ' ')}`)
  out.push('', '— Training Plan')
  return out.join('\n')
}

/** Apre WhatsApp (app sul telefono, WhatsApp Web sul computer) con il testo già scritto, da mandare a chi si vuole. */
export const whatsappUrl = (text: string): string => `https://wa.me/?text=${encodeURIComponent(text)}`
