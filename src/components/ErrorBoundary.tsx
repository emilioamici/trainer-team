import { Component, type ErrorInfo, type ReactNode } from 'react'
import { t } from '../i18n'
import { APP_VERSION } from '../lib/version'

const details = (error: unknown): string => {
  const e = error instanceof Error ? error : new Error(String(error))
  return [
    `Training Plan ${APP_VERSION}`,
    `${new Date().toISOString()}`,
    typeof location !== 'undefined' ? location.href.split('#')[0] : '',
    typeof navigator !== 'undefined' ? navigator.userAgent : '',
    '',
    `${e.name}: ${e.message}`,
    ...(e.stack ?? '').split('\n').slice(1, 8),
  ].join('\n')
}

/** Schermata di emergenza, volutamente senza hook né stato dell'app (che potrebbe essere la causa dell'errore). */
function CrashScreen({ error }: { error: unknown }) {
  const copy = async (b: HTMLButtonElement) => {
    try { await navigator.clipboard.writeText(details(error)); b.textContent = t('Copiato') } catch { b.textContent = t('Copia non riuscita') }
  }
  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto bg-surface-container-high" role="alert">
      <div className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center gap-5 px-6 py-10 text-center">
        <img src={`${import.meta.env.BASE_URL}brand/mascot-atleta-bust.webp`} alt="" draggable={false} className="h-36 select-none object-contain opacity-90" />
        <div className="space-y-2">
          <h1 className="text-2xl font-extrabold tracking-tight text-on-surface">{t('Qualcosa è andato storto')}</h1>
          <p className="text-sm text-on-surface-variant">{t('L’app ha incontrato un errore imprevisto. I tuoi dati sono al sicuro: stanno sul dispositivo e su Google Drive. Ricarica l’app per riprovare.')}</p>
        </div>
        <div className="flex w-full flex-col gap-2.5">
          <button type="button" className="btn btn-filled w-full" onClick={() => location.reload()}>{t('Ricarica l’app')}</button>
          <button type="button" className="btn btn-tonal w-full" onClick={(ev) => void copy(ev.currentTarget)}>{t('Copia i dettagli dell’errore')}</button>
        </div>
        <p className="text-xs text-on-surface-variant">{t('Se succede ancora, manda i dettagli a chi ha creato l’app.')}</p>
      </div>
    </div>
  )
}

/** Cattura gli errori di disegno dell'interfaccia: invece della pagina bianca mostra una schermata con «Ricarica». */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: unknown; failed: boolean }> {
  state = { error: null as unknown, failed: false }
  static getDerivedStateFromError(error: unknown) { return { error, failed: true } }
  componentDidCatch(error: unknown, info: ErrorInfo) { console.error('Training Plan: errore di interfaccia', error, info.componentStack) }
  render() { return this.state.failed ? <CrashScreen error={this.state.error} /> : this.props.children }
}

/** Solo per le prove automatiche: con «?__test_crash» nell'indirizzo l'interfaccia va in errore apposta. */
export function CrashTestProbe() {
  if (typeof location !== 'undefined' && location.search.includes('__test_crash')) throw new Error('Errore di prova (?__test_crash)')
  return null
}
