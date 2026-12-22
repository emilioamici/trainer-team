import { useEffect, useRef } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { isBusy, OPENING_WINDOW_MS, shouldApplyUpdate } from '../lib/updateGuard'

const HOUR = 60 * 60 * 1000

/**
 * Aggiornamento automatico, senza tasto «Aggiorna»: la versione nuova si applica all'apertura (prima di qualsiasi tocco)
 * oppure quando l'app va in background; mai con un foglio aperto o un testo scritto a metà (vedi lib/updateGuard).
 * Cerca aggiornamenti ogni ora e ogni volta che l'app torna in primo piano. Dopo il ricaricamento compare «Novità».
 * `calm` = nessun'altra schermata importante aperta (lingua, accesso, tour, Novità, Impostazioni…).
 */
export function AutoUpdate({ calm }: { calm: boolean }) {
  const reg = useRef<ServiceWorkerRegistration | undefined>(undefined)
  const openedAt = useRef(Date.now())
  const interacted = useRef(false)
  const applying = useRef(false)
  const calmRef = useRef(calm)
  calmRef.current = calm
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url, r) { reg.current = r },
  })
  const waitingRef = useRef(needRefresh)
  waitingRef.current = needRefresh

  const tryApply = () => {
    if (applying.current) return
    const go = shouldApplyUpdate({
      waiting: waitingRef.current,
      hidden: document.visibilityState === 'hidden',
      sinceOpen: Date.now() - openedAt.current,
      interacted: interacted.current,
      busy: !calmRef.current || isBusy(document),
    })
    if (!go) return
    applying.current = true
    void updateServiceWorker(true).catch(() => { applying.current = false })
  }

  useEffect(() => {
    const check = () => { void reg.current?.update().catch(() => undefined) }
    const timer = setInterval(check, HOUR)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        // tornare in primo piano è una nuova «apertura»
        openedAt.current = Date.now()
        interacted.current = false
        check()
      }
      tryApply()
    }
    const onInteract = () => { interacted.current = true }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', tryApply)
    window.addEventListener('pointerdown', onInteract, true)
    window.addEventListener('keydown', onInteract, true)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', tryApply)
      window.removeEventListener('pointerdown', onInteract, true)
      window.removeEventListener('keydown', onInteract, true)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // versione nuova appena trovata: se siamo ancora all'apertura (o in background) si applica subito
  useEffect(() => {
    if (!needRefresh) return
    tryApply()
    // all'apertura l'app potrebbe avere ancora le schermate iniziali: si riprova finché dura la finestra
    const retry = setInterval(tryApply, 1000)
    const stop = setTimeout(() => clearInterval(retry), OPENING_WINDOW_MS)
    return () => { clearInterval(retry); clearTimeout(stop) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needRefresh, calm])

  return null
}
