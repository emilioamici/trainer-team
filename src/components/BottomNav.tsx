import { m } from 'framer-motion'
import { CalendarCheck, CalendarDays, ChartNoAxesColumn, Dumbbell, User } from 'lucide-react'
import { t } from '../i18n'
import { SPATIAL_FAST } from '../lib/motion'
import type { UserRole } from '../types'

/** 'team' = Progressi dell'atleta; 'athletes' = la scheda del coach */
export type Tab = 'today' | 'plan' | 'strength' | 'team' | 'athletes'

function useDestinations(role: UserRole): { id: Tab; label: string; icon: typeof CalendarCheck }[] {
  return [
    { id: 'today', label: t('Oggi'), icon: CalendarCheck },
    { id: 'plan', label: t('Piano'), icon: CalendarDays },
    { id: 'strength', label: t('Potenziamento'), icon: Dumbbell },
    ...(role === 'coach'
      ? [{ id: 'athletes' as Tab, label: t('Atleti'), icon: User }]
      : [{ id: 'team' as Tab, label: t('Progressi'), icon: ChartNoAxesColumn }]),
  ]
}

function Destination({
  label,
  icon: Icon,
  active,
  group,
  onClick,
  className = '',
}: {
  label: string
  icon: typeof CalendarCheck
  active: boolean
  group: string
  onClick: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      className={`no-state group relative flex flex-col items-center justify-center gap-1 rounded-lg ${className}`}
    >
      <span className="relative flex h-8 w-16 items-center justify-center rounded-full">
        {active && <m.span layoutId={group} className="absolute inset-0 rounded-full bg-secondary-container" transition={SPATIAL_FAST} />}
        <span
          className={`absolute inset-0 rounded-full opacity-0 transition-opacity group-hover:opacity-[.08] group-focus-visible:opacity-10 group-active:opacity-10 ${
            active ? 'bg-on-secondary-container' : 'bg-on-surface'
          }`}
        />
        <Icon size={24} strokeWidth={active ? 2.5 : 2} className={`relative ${active ? 'text-on-secondary-container' : 'text-on-surface-variant'}`} />
      </span>
      <span className={`text-label-medium ${active ? 'font-bold text-on-surface' : 'text-on-surface-variant'}`}>{label}</span>
    </button>
  )
}

/** Navigation bar: finestre compatte (telefono, sotto i 600px). */
export function BottomNav({ tab, onChange, role }: { tab: Tab; onChange: (t: Tab) => void; role: UserRole }) {
  const items = useDestinations(role)
  return (
    <nav data-tour="nav" aria-label={t('Navigazione')} className="nav-bar fixed inset-x-0 bottom-0 z-40 bg-surface-container pb-safe md:hidden">
      <div className="flex h-20 items-stretch px-2">
        {items.map((it) => (
          <Destination key={it.id} label={it.label} icon={it.icon} active={tab === it.id} group="nav-bar" onClick={() => onChange(it.id)} className="min-w-12 flex-1" />
        ))}
      </div>
    </nav>
  )
}

/** Navigation rail: finestre medie (tablet, 600–839px). */
export function NavRail({ tab, onChange, role }: { tab: Tab; onChange: (t: Tab) => void; role: UserRole }) {
  const items = useDestinations(role)
  return (
    <aside data-tour="nav" aria-label={t('Navigazione')} className="hidden h-full w-24 shrink-0 select-none flex-col items-center gap-2 overflow-y-auto bg-surface-container pb-4 pt-8 md:flex lg:hidden">
      <nav className="flex w-full flex-col gap-2">
        {items.map((it) => (
          <Destination key={it.id} label={it.label} icon={it.icon} active={tab === it.id} group="nav-rail" onClick={() => onChange(it.id)} className="h-16 w-full" />
        ))}
      </nav>
    </aside>
  )
}

/** Navigation drawer: finestre espanse (da 840px), sempre aperto. */
export function NavDrawer({ tab, onChange, role }: { tab: Tab; onChange: (t: Tab) => void; role: UserRole }) {
  const items = useDestinations(role)
  return (
    <aside data-tour="nav" aria-label={t('Navigazione')} className="hidden h-full w-[17.5rem] shrink-0 select-none flex-col gap-1 overflow-y-auto bg-surface-container p-3 lg:flex">
      <p className="px-4 py-[1.125rem] text-title-large font-semibold text-on-surface">
        Trainer <span className="text-primary">Team</span>
      </p>
      <nav className="flex flex-col gap-1">
        {items.map(({ id, label, icon: Icon }) => {
          const active = tab === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              aria-label={label}
              aria-current={active ? 'page' : undefined}
              data-inset-focus
              className={`relative flex h-14 items-center gap-3 rounded-full pl-4 pr-6 text-label-large transition-colors ${
                active ? 'font-bold text-on-secondary-container' : 'text-on-surface-variant'
              }`}
            >
              {active && <m.span layoutId="nav-drawer" className="absolute inset-0 rounded-full bg-secondary-container" transition={SPATIAL_FAST} />}
              <Icon size={22} strokeWidth={active ? 2.5 : 2} className="relative shrink-0" />
              <span className="relative truncate">{label}</span>
            </button>
          )
        })}
      </nav>
    </aside>
  )
}
