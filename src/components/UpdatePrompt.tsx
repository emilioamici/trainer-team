import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { RefreshCw } from 'lucide-react'
import { t } from '../i18n'

const HOUR = 60 * 60 * 1000

/**
 * Avviso «Nuova versione disponibile»: l'app non si aggiorna più da sola (magari a metà allenamento): lo fa quando tocchi «Aggiorna».
 * Cerca aggiornamenti ogni ora e ogni volta che l'app torna in primo piano. `calm` = nessun'altra schermata importante aperta.
 */
export function UpdatePrompt({ calm }: { calm: boolean }) {
  let registration: ServiceWorkerRegistration | undefined
  const { needRefresh: [needRefresh, setNeedRefresh], updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url, reg) { registration = reg },
  })
  useEffect(() => {
    const check = () => { void registration?.update().catch(() => undefined) }
    const timer = setInterval(check, HOUR)
    const onVisible = () => { if (document.visibilityState === 'visible') check() }
    document.addEventListener('visibilitychange', onVisible)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onVisible) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  if (!needRefresh || !calm) return null
  return (
    <div className="fixed inset-x-0 bottom-24 z-[45] mx-auto flex max-w-md items-center gap-3 px-4 md:bottom-6" role="status" aria-live="polite">
      <div className="glass-strong flex w-full items-center gap-3 rounded-2xl p-3 shadow-lg">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand/15 text-brand"><RefreshCw size={18} /></span>
        <p className="min-w-0 flex-1 text-sm font-semibold leading-tight">{t('Nuova versione disponibile')}</p>
        <button type="button" className="btn btn-ghost !px-3 !py-1.5 !text-xs" onClick={() => setNeedRefresh(false)}>{t('Più tardi')}</button>
        <button type="button" className="btn btn-primary !px-3 !py-1.5 !text-xs" onClick={() => void updateServiceWorker(true)}>{t('Aggiorna')}</button>
      </div>
    </div>
  )
}
