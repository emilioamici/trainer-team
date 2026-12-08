import { t } from '../i18n'

const LOGO = `${import.meta.env.BASE_URL}brand/strava.webp`

/** Logo ufficiale di Strava (non va modificato nei colori né nelle proporzioni). */
export function StravaLogo({ className = 'h-5' }: { className?: string }) {
  return <img src={LOGO} alt="" draggable={false} className={`w-auto shrink-0 ${className}`} />
}

/** Badge «da Strava»: segna i dati (attività o fasi) importati da Strava. */
export function StravaBadge({ label = true }: { label?: boolean }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#fc5200]/15 px-1.5 py-0.5 align-middle text-[11px] font-bold leading-none text-[#fc5200]" title={t('Importato da Strava')} aria-label={t('Importato da Strava')} data-testid="strava-badge">
      <StravaLogo className="h-3" />
      {label && 'Strava'}
    </span>
  )
}
