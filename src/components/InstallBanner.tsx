import { useState } from 'react'
import { Smartphone, X } from 'lucide-react'
import { t } from '../i18n'
import { countVisit, dismissInstallBanner, installBannerDismissed, promptInstall, shouldShowInstallBanner, useInstallState } from '../lib/install'

// una sola volta per avvio (non a ogni disegno)
let visits = 0
export const startVisitCount = () => { if (!visits) visits = countVisit() }

/** Invito discreto in «Oggi» ad aggiungere l'app alla Home: dalla seconda apertura, finché non si chiude. */
export function InstallBanner({ calm, onHowTo }: { calm: boolean; onHowTo: () => void }) {
  const st = useInstallState()
  const [dismissed, setDismissed] = useState(installBannerDismissed)
  if (!shouldShowInstallBanner({ offer: st.offer, visits, dismissed, calm })) return null
  return (
    <div className="card mb-3 flex items-center gap-3 p-3" role="note">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary-container text-primary"><Smartphone size={18} /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold leading-tight">{t('Aggiungi Training Plan alla schermata Home')}</p>
        <p className="text-xs text-on-surface-variant">{t('Si apre con un tocco, a schermo intero.')}</p>
      </div>
      <button type="button" className="btn btn-tonal !px-3 !py-1.5 !text-xs font-bold" onClick={() => { if (st.canPrompt) void promptInstall(); else onHowTo() }}>
        {st.canPrompt ? t('Installa') : t('Come fare')}
      </button>
      <button type="button" className="icon-btn !min-h-8 !min-w-8 !p-1" aria-label={t('Chiudi')} onClick={() => { dismissInstallBanner(); setDismissed(true) }}><X size={16} /></button>
    </div>
  )
}
